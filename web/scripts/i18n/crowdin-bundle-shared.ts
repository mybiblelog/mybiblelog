/**
 * Shared helpers for the i18n scripts (Crowdin bundle export/import, key verification).
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';

export function isPlainObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** api/services/email/locales/strings.json — merged into each Crowdin locale bundle as `email`. */
export function emailLocaleStringsPath(nuxtRoot: string): string {
  return path.join(nuxtRoot, '..', 'api', 'services', 'email', 'locales', 'strings.json');
}

/** mobile/src/i18n/<locale>.ts — flat i18n-js tables. */
export function mobileLocalesDir(nuxtRoot: string): string {
  return path.join(nuxtRoot, '..', 'mobile', 'src', 'i18n');
}

/** Flat per-locale mobile bundles for crowdin.mobile.yml (gitignored with the rest of crowdin/). */
export function mobileCrowdinDir(nuxtRoot: string): string {
  return path.join(nuxtRoot, 'i18n', 'locales', 'crowdin', 'mobile');
}

/**
 * Invisible whitespace (e.g. NBSP U+00A0, common in French/Korean copy) is easy to miss in a
 * diff. `JSON.stringify` emits such characters literally, so re-escape them as `\uXXXX` to keep
 * them visible in source (matching how they were originally authored). Codepoints
 * mirror ESLint's irregular-whitespace list, minus those `JSON.stringify` already escapes
 * (control chars below U+0020, which include \v and \f).
 */
const IRREGULAR_WHITESPACE = new Set<number>([
  0x0085, 0x00A0, 0x1680, 0x180E,
  0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007,
  0x2008, 0x2009, 0x200A, 0x200B, 0x2028, 0x2029, 0x202F, 0x205F,
  0x3000, 0xFEFF,
]);

export function escapeIrregularWhitespace(json: string): string {
  let out = '';
  for (const ch of json) {
    const cp = ch.codePointAt(0)!;
    out += IRREGULAR_WHITESPACE.has(cp)
      ? `\\u${cp.toString(16).padStart(4, '0')}`
      : ch;
  }
  return out;
}

/** Component and page messages for one locale: web/i18n/locales/<locale>.json. */
export type ComponentMessages = {
  components: Record<string, Record<string, unknown>>;
  pages: Record<string, Record<string, unknown>>;
};

export const COMPONENT_MESSAGE_SECTIONS = ['components', 'pages'] as const;

export function componentMessagesPath(nuxtRoot: string, locale: string): string {
  return path.join(nuxtRoot, 'i18n', 'locales', `${locale}.json`);
}

function messageSection(v: unknown, filePath: string, section: string): Record<string, Record<string, unknown>> {
  if (!isPlainObject(v)) {
    throw new Error(`${filePath}: "${section}" must be an object keyed by file path`);
  }
  const out: Record<string, Record<string, unknown>> = {};
  for (const [k, m] of Object.entries(v)) {
    out[k] = isPlainObject(m) ? m : {};
  }
  return out;
}

export async function readComponentMessages(nuxtRoot: string, locale: string): Promise<ComponentMessages> {
  const filePath = componentMessagesPath(nuxtRoot, locale);
  const parsed = JSON.parse(await fs.readFile(filePath, 'utf8')) as unknown;
  if (!isPlainObject(parsed)) {
    throw new Error(`${filePath}: root must be a JSON object`);
  }
  return {
    components: messageSection(parsed.components, filePath, 'components'),
    pages: messageSection(parsed.pages, filePath, 'pages'),
  };
}

function sortByKey<T>(obj: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.keys(obj).sort((a, b) => a.localeCompare(b)).map(k => [k, obj[k]]));
}

export async function writeComponentMessages(
  nuxtRoot: string,
  locale: string,
  messages: ComponentMessages,
): Promise<void> {
  const sorted = { components: sortByKey(messages.components), pages: sortByKey(messages.pages) };
  const json = escapeIrregularWhitespace(JSON.stringify(sorted, null, 2));
  await fs.writeFile(componentMessagesPath(nuxtRoot, locale), `${json}\n`, 'utf8');
}

export async function* walkVueFiles(dir: string): AsyncGenerator<string> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      yield * walkVueFiles(full);
    }
    else if (ent.isFile() && ent.name.endsWith('.vue')) {
      yield full;
    }
  }
}

/** `app/<section>/log/LogEntry.vue` → `log/LogEntry` (the key under `components` / `pages`). */
export function toRelKey(vueFilePath: string, rootDir: string): string {
  const rel = path.relative(rootDir, vueFilePath);
  return rel.replace(/\.vue$/i, '').split(path.sep).join('/');
}
