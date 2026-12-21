/**
 * Verifies shared/i18n/locales/<locale>/*.json against English:
 * - the same namespace files,
 * - the same dot-notation leaf keys,
 * - no empty messages,
 * - valid ICU MessageFormat (except email.json, which keeps the API's own `{{name}}` syntax),
 * - the same displayed argument names per message as English (a plural's `count` selector may
 *   be dropped where the locale needs no plural, e.g. Korean),
 * - an `other` branch in every plural, plus every category the locale's CLDR rules give a
 *   whole-number count (Ukrainian one/few/many; `many` for French millions is not required).
 *
 * Locales come from @mybiblelog/shared. Mobile key parity is enforced by TypeScript instead.
 *
 * Usage: npm run i18n:verify-keys   (exit 1 on any problem)
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser';
import { defaultLocale, getLocaleCodes } from '@mybiblelog/shared';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const NUXT_ROOT = path.resolve(SCRIPT_DIR, '../..');
const SHARED_LOCALES_DIR = path.resolve(NUXT_ROOT, '../shared/i18n/locales');

/** locale → namespace file name (without .json) → parsed JSON */
export type Catalog = Record<string, Record<string, unknown>>;

export function flattenMessages(obj: unknown, prefix = '', out: Record<string, unknown> = {}): Record<string, unknown> {
  if (obj !== null && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj)) {
      flattenMessages(v, prefix ? `${prefix}.${k}` : k, out);
    }
  }
  else {
    out[prefix] = obj;
  }
  return out;
}

/** Namespaces that keep their own placeholder syntax instead of ICU. */
const NON_ICU_NAMESPACES = new Set(['email']);

/**
 * Argument names a message displays. In ICU messages a name used only to
 * select a plural/select branch is left out: a locale with one plural form
 * (Korean) needs no selector.
 */
export function placeholders(message: string, namespace: string): string[] {
  if (NON_ICU_NAMESPACES.has(namespace)) {
    return [...new Set([...message.matchAll(/\{\{(\w+)\}\}/g)].map(m => m[1]!))].sort();
  }
  const shown = new Set<string>();
  const walk = (els: MessageFormatElement[]) => {
    for (const el of els) {
      if (el.type === TYPE.argument || el.type === TYPE.number || el.type === TYPE.date || el.type === TYPE.time) {
        shown.add(el.value);
      }
      else if (el.type === TYPE.plural || el.type === TYPE.select) {
        Object.values(el.options).forEach(o => walk(o.value));
      }
      else if (el.type === TYPE.tag) {
        walk(el.children);
      }
    }
  };
  walk(parse(message, { ignoreTag: true }));
  return [...shown].sort();
}

/** The plural categories whole-number counts reach in a locale. */
function requiredCategories(locale: string): string[] {
  const rules = new Intl.PluralRules(locale);
  const reached = new Set<string>(['other']);
  for (let n = 0; n <= 1000; n++) {
    reached.add(rules.select(n));
  }
  return rules.resolvedOptions().pluralCategories.filter(c => reached.has(c));
}

/** Syntax and plural-category problems in one ICU message. */
export function icuProblems(message: string, locale: string): string[] {
  let ast: MessageFormatElement[];
  try {
    ast = parse(message, { ignoreTag: true, requiresOtherClause: true });
  }
  catch (err) {
    return [`invalid ICU (${(err as Error).message})`];
  }
  const problems: string[] = [];
  const required = requiredCategories(locale);
  const walk = (els: MessageFormatElement[]) => {
    for (const el of els) {
      if (el.type === TYPE.plural) {
        const missing = required.filter(c => !(c in el.options));
        if (missing.length) {
          problems.push(`plural {${el.value}} lacks ${missing.join(', ')}`);
        }
      }
      if (el.type === TYPE.plural || el.type === TYPE.select) {
        Object.values(el.options).forEach(o => walk(o.value));
      }
      else if (el.type === TYPE.tag) {
        walk(el.children);
      }
    }
  };
  walk(ast);
  return problems;
}

export function verifyCatalog(catalog: Catalog, baseLocale: string): string[] {
  const problems: string[] = [];
  const base = catalog[baseLocale] ?? {};
  const baseFiles = Object.keys(base).sort();

  for (const [locale, files] of Object.entries(catalog)) {
    const fileNames = Object.keys(files).sort();
    for (const f of baseFiles.filter(x => !fileNames.includes(x))) {
      problems.push(`${locale}: missing ${f}.json`);
    }
    for (const f of fileNames.filter(x => !baseFiles.includes(x))) {
      problems.push(`${locale}: extra ${f}.json`);
    }

    for (const ns of fileNames.filter(x => baseFiles.includes(x))) {
      const msgs = flattenMessages(files[ns]);
      const baseMsgs = flattenMessages(base[ns]);
      const where = `${locale}/${ns}.json`;
      for (const key of Object.keys(baseMsgs).filter(k => !(k in msgs))) {
        problems.push(`${where}: missing key ${key}`);
      }
      for (const [key, value] of Object.entries(msgs)) {
        if (!(key in baseMsgs)) {
          problems.push(`${where}: extra key ${key}`);
          continue;
        }
        if (typeof value !== 'string') {
          problems.push(`${where}: ${key} is not a string`);
          continue;
        }
        if (value.trim() === '') {
          problems.push(`${where}: ${key} is empty`);
          continue;
        }
        if (!NON_ICU_NAMESPACES.has(ns)) {
          const icu = icuProblems(value, locale);
          if (icu.length) {
            problems.push(...icu.map(p => `${where}: ${key} ${p}`));
            continue;
          }
        }
        const baseValue = baseMsgs[key];
        if (locale !== baseLocale && typeof baseValue === 'string'
          && (NON_ICU_NAMESPACES.has(ns) || icuProblems(baseValue, baseLocale).length === 0)) {
          const want = placeholders(baseValue, ns);
          const got = placeholders(value, ns);
          if (want.join() !== got.join()) {
            problems.push(`${where}: ${key} placeholders {${got.join(', ')}} differ from ${baseLocale} {${want.join(', ')}}`);
          }
        }
      }
    }
  }
  return problems;
}

async function readCatalog(locales: string[]): Promise<Catalog> {
  const catalog: Catalog = {};
  for (const locale of locales) {
    catalog[locale] = {};
    const dir = path.join(SHARED_LOCALES_DIR, locale);
    let names: string[];
    try {
      names = (await fs.readdir(dir)).filter(n => n.endsWith('.json'));
    }
    catch {
      continue; // reported as missing files by verifyCatalog
    }
    for (const name of names) {
      catalog[locale]![name.slice(0, -'.json'.length)] = JSON.parse(await fs.readFile(path.join(dir, name), 'utf8')) as unknown;
    }
  }
  return catalog;
}

async function main() {
  const locales = getLocaleCodes();
  const catalog = await readCatalog(locales);
  const problems = verifyCatalog(catalog, defaultLocale);

  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error(`\n${problems.length} problem(s).`);
    process.exitCode = 1;
    return;
  }
  const others = locales.filter(l => l !== defaultLocale);
  const files = Object.keys(catalog[defaultLocale] ?? {}).length;
  console.log(`OK: ${defaultLocale} ↔ [${others.join(', ')}]: same keys and placeholders in ${files} namespace file(s).`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
