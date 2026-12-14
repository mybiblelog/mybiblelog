/**
 * Statically resolves every translation key the web app uses against
 * shared/i18n/locales/en, so a rewrite can't silently break a key.
 *
 * - Bindings: `const { t, te: hasKey, t: tc } = useTranslation('<ns>', { keyPrefix: '<p>' })`.
 *   Literal calls (`t('a.b')`, `t.resolveKey('a')`, `<i18n-trans :t="t" i18n-key="a">`) must
 *   resolve to `<ns>.<p>.<key>` in the English catalog.
 * - Full global keys passed to `$t` / `i18n.t` / an unbound `t` / `<i18n-t keypath>` are checked
 *   when they start with a namespace name (`errors.api_error.x`).
 * - Dynamic keys (template literals, variables) must be listed in dynamic-keys.json, keyed by
 *   file and the exact first-argument source, with the keys they can produce (a trailing `*`
 *   marks a whole subtree as used). The entry `"*"` lists full keys a file reads indirectly
 *   (e.g. through a `Translator` built from a component's `t`), so they count as used.
 * - Unused English keys are reported; `--strict` also fails on them.
 *
 * Scans web/app and shared/ (paths in reports and dynamic-keys.json are relative to web/app,
 * so shared files appear as ../../shared/...).
 *
 * Usage: npm run i18n:check-usage [-- --strict]
 */
import { existsSync, promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const NUXT_ROOT = path.resolve(SCRIPT_DIR, '../..');
const APP_DIR = path.join(NUXT_ROOT, 'app');
/** Shared code translates through a `Translator` with full keys, so it is scanned too. */
const SHARED_DIR = path.join(NUXT_ROOT, '..', 'shared');
const EN_DIR = path.join(NUXT_ROOT, '..', 'shared', 'i18n', 'locales', 'en');
const ALLOWLIST_PATH = path.join(SCRIPT_DIR, 'dynamic-keys.json');

export type Catalog = { keys: Set<string>; namespaces: Set<string> };
export type DynamicAllowlist = Record<string, Record<string, string[]>>;

export type Finding = { file: string; line: number; message: string };
export type ScanResult = {
  used: Set<string>;
  missing: Finding[];
  dynamic: Finding[];
};

type Binding = { ns: string; prefix: string; kind: 't' | 'te' };

export function flattenKeys(obj: unknown, prefix: string, out: Set<string>): Set<string> {
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      flattenKeys(v, prefix ? `${prefix}.${k}` : k, out);
    }
  }
  else {
    out.add(prefix);
  }
  return out;
}

/** Read by the API (email templates), never by the web app. */
const API_ONLY_NAMESPACES = new Set(['email']);

export async function loadCatalog(dir = EN_DIR): Promise<Catalog> {
  const keys = new Set<string>();
  const namespaces = new Set<string>();
  for (const file of (await fs.readdir(dir)).filter(f => f.endsWith('.json'))) {
    const ns = file.replace(/\.json$/, '');
    if (API_ONLY_NAMESPACES.has(ns)) {
      continue;
    }
    namespaces.add(ns);
    flattenKeys(JSON.parse(await fs.readFile(path.join(dir, file), 'utf8')), ns, keys);
  }
  return { keys, namespaces };
}

function lineAt(source: string, index: number): number {
  return source.slice(0, index).split('\n').length;
}

/** Reads the first call argument starting at `start` (just after the `(`). */
function readFirstArg(source: string, start: number): { raw: string; literal: string | null } {
  let i = start;
  while (/\s/.test(source[i] ?? '')) { i += 1; }
  const quote = source[i];
  if (quote === '\'' || quote === '"' || quote === '`') {
    let j = i + 1;
    while (j < source.length && source[j] !== quote) {
      j += source[j] === '\\' ? 2 : 1;
    }
    const raw = source.slice(i, j + 1);
    const body = source.slice(i + 1, j);
    const dynamic = quote === '`' && body.includes('${');
    return { raw, literal: dynamic ? null : body };
  }
  let depth = 0;
  let j = i;
  for (; j < source.length; j += 1) {
    const c = source[j];
    if (c === '(' || c === '[' || c === '{') { depth += 1; }
    else if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) { break; }
      depth -= 1;
    }
    else if (c === ',' && depth === 0) { break; }
  }
  return { raw: source.slice(i, j).trim(), literal: null };
}

/**
 * Blanks out comments (keeping offsets and line numbers) so examples in docs
 * comments aren't scanned. `//` only counts at line start or after whitespace,
 * so URLs in strings survive.
 */
export function stripComments(source: string): string {
  const blank = (m: string) => m.replace(/[^\n]/g, ' ');
  return source
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .replace(/(^|\s)\/\/[^\n]*/g, blank);
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function findBindings(source: string): Map<string, Binding> {
  const bindings = new Map<string, Binding>();
  const re = /const\s*\{([^}]*)\}\s*=\s*useTranslation\(\s*['"]([\w-]+)['"]\s*(?:,\s*\{\s*keyPrefix:\s*['"]([^'"]+)['"]\s*,?\s*\}\s*)?\)/g;
  for (const m of source.matchAll(re)) {
    const [, members = '', ns = '', prefix = ''] = m;
    for (const part of members.split(',').map(p => p.trim()).filter(Boolean)) {
      const [prop = '', alias] = part.split(':').map(p => p.trim());
      if (prop === 't' || prop === 'te') {
        bindings.set(alias || prop, { ns, prefix, kind: prop });
      }
    }
  }
  return bindings;
}

function fullKey(binding: Binding, key: string): string {
  return [binding.ns, binding.prefix, key].filter(Boolean).join('.');
}

export function scanSource(
  file: string,
  source: string,
  catalog: Catalog,
  allowlist: DynamicAllowlist,
): ScanResult {
  source = stripComments(source);
  const result: ScanResult = {
    used: new Set(),
    missing: [],
    dynamic: [],
  };
  const bindings = findBindings(source);
  const fileAllow = allowlist[file] ?? {};

  const markUsed = (key: string, index: number) => {
    if (key.endsWith('*')) {
      const prefix = key.slice(0, -1);
      const hits = [...catalog.keys].filter(k => k.startsWith(prefix));
      if (!hits.length) {
        result.missing.push({ file, line: lineAt(source, index), message: `no keys under "${prefix}"` });
      }
      hits.forEach(k => result.used.add(k));
      return;
    }
    if (catalog.keys.has(key)) {
      result.used.add(key);
    }
    else {
      result.missing.push({ file, line: lineAt(source, index), message: `missing key "${key}"` });
    }
  };

  const handleDynamic = (raw: string, index: number, resolve: (key: string) => string) => {
    const allowed = fileAllow[raw];
    if (allowed) {
      allowed.forEach(k => markUsed(resolve(k), index));
    }
    else {
      result.dynamic.push({ file, line: lineAt(source, index), message: `dynamic key ${raw}` });
    }
  };

  fileAllow['*']?.forEach(k => markUsed(k, 0));

  // Calls through useTranslation bindings: name(...) and name.resolveKey(...).
  for (const [name, binding] of bindings) {
    const re = new RegExp(`(?<![\\w$.])${escapeRe(name)}(?:\\.resolveKey)?\\(`, 'g');
    for (const m of source.matchAll(re)) {
      const start = m.index + m[0].length;
      // Skip the binding declaration itself (`{ t }` is not a call) and `te(` matched by `t`.
      const { raw, literal } = readFirstArg(source, start);
      if (!raw) { continue; }
      const resolve = (key: string) => fullKey(binding, key);
      if (literal !== null) { markUsed(resolve(literal), m.index); }
      else { handleDynamic(raw, m.index, resolve); }
    }
  }

  // <i18n-trans :t="tc" i18n-key="x">
  for (const m of source.matchAll(/<i18n-trans\b[^>]*>/g)) {
    const tag = m[0];
    const tName = /:t="(\w+)"/.exec(tag)?.[1];
    const binding = tName ? bindings.get(tName) : undefined;
    const staticKey = /\si18n-key="([^"]+)"/.exec(tag)?.[1];
    const dynamicKey = /:i18n-key="([^"]+)"/.exec(tag)?.[1];
    if (!binding) {
      result.missing.push({ file, line: lineAt(source, m.index), message: '<i18n-trans> without a useTranslation `t` binding' });
      continue;
    }
    if (staticKey) { markUsed(fullKey(binding, staticKey), m.index); }
    else if (dynamicKey) { handleDynamic(dynamicKey, m.index, k => fullKey(binding, k)); }
  }

  // Full global keys: $t('ns.x'), i18n.t('ns.x'), unbound t('ns.x'), <i18n-t keypath="ns.x">.
  const isGlobalKey = (key: string) => key.includes('.') && catalog.namespaces.has(key.split('.')[0] ?? '');
  for (const m of source.matchAll(/(?<![\w])(?:\$t|\$te|(?:[\w$]+\.)?(?:t|te))\(/g)) {
    const callee = m[0].slice(0, -1);
    if (bindings.has(callee)) { continue; }
    const { raw, literal } = readFirstArg(source, m.index + m[0].length);
    if (literal !== null && isGlobalKey(literal)) {
      markUsed(literal, m.index);
    }
    else if (literal === null && fileAllow[raw]) {
      handleDynamic(raw, m.index, k => k);
    }
  }
  for (const m of source.matchAll(/<i18n-t\b[^>]*\skeypath="([^"]+)"/g)) {
    if (m[1] && isGlobalKey(m[1])) { markUsed(m[1], m.index); }
  }

  return result;
}

const SKIP_DIRS = new Set(['node_modules', 'dist', 'locales']);

async function* walk(dir: string): AsyncGenerator<string> {
  for (const ent of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (!SKIP_DIRS.has(ent.name)) { yield * walk(full); }
    }
    else if (/\.(vue|ts)$/.test(ent.name) && !/\.(d|test)\.ts$/.test(ent.name)) { yield full; }
  }
}

async function main() {
  const strict = process.argv.includes('--strict');
  const catalog = await loadCatalog();
  const allowlist: DynamicAllowlist = existsSync(ALLOWLIST_PATH)
    ? JSON.parse(await fs.readFile(ALLOWLIST_PATH, 'utf8')) as DynamicAllowlist
    : {};
  const used = new Set<string>();
  const missing: Finding[] = [];
  const dynamic: Finding[] = [];

  const files: string[] = [];
  for (const root of [APP_DIR, SHARED_DIR]) {
    for await (const abs of walk(root)) { files.push(abs); }
  }
  for (const abs of files) {
    const file = path.relative(APP_DIR, abs).split(path.sep).join('/');
    const r = scanSource(file, await fs.readFile(abs, 'utf8'), catalog, allowlist);
    r.used.forEach(k => used.add(k));
    missing.push(...r.missing);
    dynamic.push(...r.dynamic);
  }

  const unused = [...catalog.keys].filter(k => !used.has(k)).sort();
  const print = (title: string, items: Finding[]) => {
    if (!items.length) { return; }
    console.error(`\n${title}: ${items.length}`);
    for (const f of items) { console.error(`  app/${f.file}:${f.line}  ${f.message}`); }
  };
  print('Unresolved keys', missing);
  print('Dynamic keys not in scripts/i18n/dynamic-keys.json', dynamic);
  if (unused.length) {
    console[strict ? 'error' : 'warn'](`\nUnused keys in shared/i18n/locales/en: ${unused.length}`);
    for (const k of unused) { console[strict ? 'error' : 'warn'](`  ${k}`); }
  }

  if (missing.length || dynamic.length || (strict && unused.length)) {
    process.exitCode = 1;
    return;
  }
  console.log(`OK: ${used.size} of ${catalog.keys.size} English keys referenced.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  void main();
}
