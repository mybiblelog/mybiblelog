/**
 * Verifies that every non-English locale has the same dot-notation leaf keys as English for:
 * - Global messages in web/i18n/locales/locales.ts
 * - api/services/email/locales/strings.json (per locale)
 * - Component/page messages in web/i18n/locales/<locale>.json (per file-path scope)
 *
 * It also checks that each `useComponentI18n('<section>/<path>')` call names its own file and has
 * messages, that every message scope belongs to a file that uses it, and that no .vue file has an
 * inline <i18n> block (those would ship every locale to every visitor).
 *
 * Locales come from @mybiblelog/shared (same list as the app). Does not use web/i18n/locales/crowdin/
 * so CI works without running export-crowdin first.
 *
 * Usage: npm run i18n:verify-keys (runs via tsx)
 * Exit 1 on any mismatch.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultLocale, getLocaleCodes } from '@mybiblelog/shared';
import globalLocales from '../../i18n/locales/locales';
import {
  COMPONENT_MESSAGE_SECTIONS,
  type ComponentMessages,
  emailLocaleStringsPath,
  isPlainObject,
  readComponentMessages,
  toRelKey,
  walkVueFiles,
} from './crowdin-bundle-shared';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const NUXT_ROOT = path.resolve(SCRIPT_DIR, '../..');

function flattenKeys(obj: unknown, prefix = ''): string[] {
  const keys: string[] = [];
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
    return keys;
  }
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, p));
    }
    else {
      keys.push(p);
    }
  }
  return keys.sort();
}

function compareMessages(
  baseLabel: string,
  en: unknown,
  other: unknown,
  locale: string,
): boolean {
  const ek = flattenKeys(en);
  const ok = flattenKeys(other);
  const es = new Set(ek);
  const os = new Set(ok);
  const missing = ek.filter(k => !os.has(k));
  const extra = ok.filter(k => !es.has(k));
  if (missing.length || extra.length) {
    console.error(`\n${baseLabel}`);
    if (missing.length) {
      console.error(`  Missing in ${locale}:`, missing.join(', '));
    }
    if (extra.length) {
      console.error(`  Extra in ${locale}:`, extra.join(', '));
    }
    return false;
  }
  return true;
}

function asMessageObject(v: unknown): Record<string, unknown> | null {
  if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
    return v as Record<string, unknown>;
  }
  return null;
}

const INLINE_I18N_BLOCK_RE = /^<i18n(?![-\w])/m;
const SCOPE_CALL_RE = /useComponentI18n\(\s*['"]([^'"]+)['"]\s*\)/g;

/** Scope calls and stray <i18n> blocks in app/components, app/pages, and app/layouts. */
async function verifyVueFiles(en: ComponentMessages): Promise<{ used: Set<string>; ok: boolean }> {
  const used = new Set<string>();
  let ok = true;
  for (const section of ['components', 'pages', 'layouts'] as const) {
    const dir = path.join(NUXT_ROOT, 'app', section);
    for await (const file of walkVueFiles(dir)) {
      const src = await fs.readFile(file, 'utf8');
      const own = `${section}/${toRelKey(file, dir)}`;
      if (INLINE_I18N_BLOCK_RE.test(src)) {
        console.error(`\n${own}.vue: inline <i18n> block; move its messages to web/i18n/locales/<locale>.json`);
        ok = false;
      }
      for (const [, scope] of src.matchAll(SCOPE_CALL_RE)) {
        used.add(scope);
        if (scope !== own) {
          console.error(`\n${own}.vue: useComponentI18n('${scope}') should be useComponentI18n('${own}')`);
          ok = false;
        }
        const slash = scope.indexOf('/');
        const sec = scope.slice(0, slash) as keyof ComponentMessages;
        if (!COMPONENT_MESSAGE_SECTIONS.includes(sec) || !(scope.slice(slash + 1) in en[sec])) {
          console.error(`\n${own}.vue: no messages for '${scope}' in en.json`);
          ok = false;
        }
      }
    }
  }
  return { used, ok };
}

async function verifyComponentMessages(otherLocales: string[]): Promise<{ checked: number; ok: boolean }> {
  const en = await readComponentMessages(NUXT_ROOT, defaultLocale);
  const { used, ok: vueOk } = await verifyVueFiles(en);
  let ok = vueOk;
  let checked = 0;
  const others = await Promise.all(otherLocales.map(loc => readComponentMessages(NUXT_ROOT, loc)));
  for (const section of COMPONENT_MESSAGE_SECTIONS) {
    const scopes = new Set([...Object.keys(en[section]), ...others.flatMap(o => Object.keys(o[section]))]);
    for (const rel of [...scopes].sort()) {
      const scope = `${section}/${rel}`;
      checked += 1;
      if (!used.has(scope)) {
        console.error(`\n${scope}: messages in web/i18n/locales/ but no file calls useComponentI18n('${scope}')`);
        ok = false;
      }
      otherLocales.forEach((loc, i) => {
        const label = `${scope} (${loc}.json)`;
        if (!compareMessages(label, en[section][rel] ?? {}, others[i][section][rel] ?? {}, loc)) {
          ok = false;
        }
      });
    }
  }
  return { checked, ok };
}

async function main() {
  const otherLocales = getLocaleCodes().filter(c => c !== defaultLocale).sort();
  let ok = true;

  const enMessages = globalLocales[defaultLocale];
  if (!enMessages) {
    console.error(`Missing default locale "${defaultLocale}" in web/i18n/locales/locales.ts`);
    process.exitCode = 1;
    return;
  }

  for (const locale of otherLocales) {
    const otherMessages = globalLocales[locale as keyof typeof globalLocales];
    if (otherMessages === undefined) {
      console.error(`\nMissing locale object for "${locale}" in web/i18n/locales/locales.ts`);
      ok = false;
      continue;
    }
    if (!compareMessages(`locales.ts en vs ${locale}`, enMessages, otherMessages, locale)) {
      ok = false;
    }
  }

  const emailPath = emailLocaleStringsPath(NUXT_ROOT);
  let emailRoot: unknown;
  try {
    emailRoot = JSON.parse(await fs.readFile(emailPath, 'utf8'));
  }
  catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`\nFailed to read or parse email strings: ${emailPath}\n  ${msg}`);
    ok = false;
    emailRoot = null;
  }
  if (emailRoot !== null) {
    if (!isPlainObject(emailRoot)) {
      console.error(`\n${emailPath}: root must be a JSON object keyed by locale`);
      ok = false;
    }
    else {
      const enEmail = asMessageObject(emailRoot[defaultLocale]);
      if (!enEmail) {
        console.error(
          `\n${emailPath}: missing or invalid "${defaultLocale}" message object`,
        );
        ok = false;
      }
      else {
        for (const loc of otherLocales) {
          const otherEmail = asMessageObject(emailRoot[loc]) ?? {};
          if (!compareMessages(`email/strings.json en vs ${loc}`, enEmail, otherEmail, loc)) {
            ok = false;
          }
        }
      }
    }
  }

  const components = await verifyComponentMessages(otherLocales);
  ok = ok && components.ok;

  if (!ok) {
    process.exitCode = 1;
  }
  else {
    console.log(
      `OK: key parity en ↔ [${otherLocales.join(', ')}] (locales.ts + email/strings.json + ${components.checked} component/page scope(s)).`,
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
