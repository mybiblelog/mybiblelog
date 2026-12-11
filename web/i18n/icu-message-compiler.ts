import { IntlMessageFormat } from 'intl-messageformat';
import { TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser';
import type { MessageCompiler, MessageContext } from 'vue-i18n';

// Messages are ICU MessageFormat (`{count, plural, one {…} other {…}}`), the
// syntax react-i18next (via i18next-icu) and Crowdin also read, so the shared
// catalog isn't tied to vue-i18n's `a | b` plurals. vue-i18n only caches the
// compiles of its own JIT compiler, so this one caches per (locale, message).

type Compiled = {
  format: IntlMessageFormat;
  /** Every argument the message reads; missing ones render empty, as vue-i18n did. */
  args: string[];
  /** Arguments that select a branch (plural/select) or are number-formatted. */
  typed: Set<string>;
};

function collectArgs(elements: MessageFormatElement[], args: Set<string>, typed: Set<string>) {
  for (const el of elements) {
    switch (el.type) {
    case TYPE.argument:
      args.add(el.value);
      break;
    case TYPE.number:
    case TYPE.date:
    case TYPE.time:
      args.add(el.value);
      typed.add(el.value);
      break;
    case TYPE.plural:
    case TYPE.select:
      args.add(el.value);
      typed.add(el.value);
      for (const option of Object.values(el.options)) {
        collectArgs(option.value, args, typed);
      }
      break;
    case TYPE.tag:
      collectArgs(el.children, args, typed);
      break;
    }
  }
}

const cache = new Map<string, Compiled>();

function compile(message: string, locale: string): Compiled {
  const cacheKey = `${locale}\u0000${message}`;
  let compiled = cache.get(cacheKey);
  if (!compiled) {
    // `ignoreTag`: `<` and `>` are plain text, as they were under vue-i18n.
    const format = new IntlMessageFormat(message, locale, undefined, { ignoreTag: true });
    const args = new Set<string>();
    const typed = new Set<string>();
    collectArgs(format.getAst(), args, typed);
    compiled = { format, args: [...args], typed };
    cache.set(cacheKey, compiled);
  }
  return compiled;
}

/**
 * The values ICU formats. A number in a plain `{name}` is passed as a string,
 * so it renders exactly as vue-i18n rendered it (`2026`, not `2,026`); only
 * plural/select selectors and explicit `{x, number}` arguments stay numeric.
 */
function toValues(compiled: Compiled, values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const name of compiled.args) {
    const value = values[name];
    if (compiled.typed.has(name)) {
      out[name] = value ?? Number.NaN; // a missing count selects `other`
    }
    else {
      out[name] = typeof value === 'number' ? String(value) : (value ?? '');
    }
  }
  return out;
}

type CompileErrorLike = Parameters<NonNullable<Parameters<MessageCompiler>[1]['onError']>>[0];
const compileError = (message: string) => Object.assign(new SyntaxError(message), { code: 0 }) as unknown as CompileErrorLike;

export const icuMessageCompiler: MessageCompiler = (message, { locale, key, onError }) => {
  if (typeof message !== 'string') {
    // Every message comes from the JSON loaders as a string; a precompiled AST
    // would mean the module started compiling messages itself.
    onError?.(compileError(`Message "${key}" is not a string; ICU messages must not be precompiled.`));
    return () => key;
  }
  let compiled: Compiled;
  try {
    compiled = compile(message, locale);
  }
  catch (err) {
    onError?.(compileError(`Invalid ICU message "${key}" (${locale}): ${(err as Error).message}`));
    return () => message;
  }
  return (ctx: MessageContext) => {
    const values = toValues(compiled, ctx.values as Record<string, unknown>);
    const result = compiled.format.format<unknown>(values as never);
    // `<i18n-t>` (ctx.type 'vnode') fills placeholders with slot VNodes and
    // takes the parts as children; `t()` wants one string.
    const parts = Array.isArray(result) ? result : [result];
    return (ctx.type === 'vnode' ? parts : parts.join('')) as string;
  };
};
