/**
 * Builds one merged JSON per locale under web/i18n/locales/crowdin/ for Crowdin CLI uploads.
 * Sources: web/i18n/locales/locales.ts (global) + api/services/email/locales/strings.json (email) +
 * web/i18n/locales/<locale>.json (component and page messages).
 *
 * After editing strings in the repo, run this before:
 *   - crowdin upload sources (English / source copy)
 *   - crowdin upload translations (non-English bundles, after local fixes in the repo)
 *
 * Usage: npm run i18n:export-crowdin
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getLocaleCodes } from '@mybiblelog/shared';
import globalLocales from '../../i18n/locales/locales';
import {
  emailLocaleStringsPath,
  isPlainObject,
  readComponentMessages,
} from './crowdin-bundle-shared';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const NUXT_ROOT = path.resolve(SCRIPT_DIR, '../..');

function sortRecordKeys<T extends Record<string, unknown>>(obj: T): T {
  const out = {} as T;
  for (const k of Object.keys(obj).sort((a, b) => a.localeCompare(b))) {
    (out as Record<string, unknown>)[k] = obj[k];
  }
  return out;
}

async function loadEmailStringsRoot(filePath: string): Promise<Record<string, unknown>> {
  const raw = await fs.readFile(filePath, 'utf8');
  const parsed = JSON.parse(raw) as unknown;
  if (!isPlainObject(parsed)) {
    throw new Error(`${filePath}: expected JSON object keyed by locale codes`);
  }
  return parsed;
}

async function main() {
  const localeCodes = getLocaleCodes();
  const outDir = path.join(NUXT_ROOT, 'i18n', 'locales', 'crowdin');

  const emailStringsPath = emailLocaleStringsPath(NUXT_ROOT);
  const emailRoot = await loadEmailStringsRoot(emailStringsPath);

  await fs.mkdir(outDir, { recursive: true });

  for (const locale of localeCodes) {
    const globalMsg = globalLocales[locale as keyof typeof globalLocales];
    if (!globalMsg) {
      throw new Error(`Missing global locale "${locale}" in locales/locales.ts`);
    }

    const { components, pages } = await readComponentMessages(NUXT_ROOT, locale);

    const emailRaw = emailRoot[locale];
    const emailMsg = isPlainObject(emailRaw) ? emailRaw : {};

    const bundle = {
      global: structuredClone(globalMsg) as Record<string, unknown>,
      email: structuredClone(emailMsg) as Record<string, unknown>,
      components: sortRecordKeys(components),
      pages: sortRecordKeys(pages),
    };

    const outPath = path.join(outDir, `${locale}.json`);
    await fs.writeFile(outPath, `${JSON.stringify(bundle, null, 2)}\n`, 'utf8');
  }

  const relOut = path.relative(process.cwd(), outDir);
  console.log(`Wrote ${localeCodes.length} file(s) to ${relOut}/`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
