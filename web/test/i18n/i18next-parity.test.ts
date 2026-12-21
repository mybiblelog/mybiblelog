// Proves the shared catalog is framework-neutral: every message renders the
// same under i18next + i18next-icu (what a React web app would use, through
// react-i18next) as under vue-i18n with the app's ICU compiler.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createI18n } from 'vue-i18n';
import i18next from 'i18next';
import ICU from 'i18next-icu';
import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser';
import { getLocaleCodes } from '@mybiblelog/shared';
import { icuMessageCompiler } from '../../i18n/icu-message-compiler';

const LOCALES_DIR = path.resolve(__dirname, '../../../shared/i18n/locales');
/** email.json keeps the API's `{{name}}` syntax and is never rendered by a UI. */
const NON_UI_NAMESPACES = new Set(['email']);
const COUNTS = [0, 1, 2, 5, 11, 21];

type Tree = { [key: string]: string | Tree };

function readLocale(locale: string): Record<string, Tree> {
  const dir = path.join(LOCALES_DIR, locale);
  return Object.fromEntries(
    readdirSync(dir)
      .filter(f => f.endsWith('.json') && !NON_UI_NAMESPACES.has(f.slice(0, -5)))
      .map(f => [f.slice(0, -5), JSON.parse(readFileSync(path.join(dir, f), 'utf8')) as Tree]),
  );
}

function flatten(tree: Tree, prefix = '', out: Record<string, string> = {}): Record<string, string> {
  for (const [k, v] of Object.entries(tree)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') {
      out[key] = v;
    }
    else {
      flatten(v, key, out);
    }
  }
  return out;
}

/** Plain arguments and plural/select selectors in a message. */
function argumentsOf(message: string) {
  const plain = new Set<string>();
  const selectors = new Set<string>();
  const walk = (els: MessageFormatElement[]) => {
    for (const el of els) {
      if (el.type === TYPE.argument || el.type === TYPE.number) {
        plain.add(el.value);
      }
      else if (el.type === TYPE.plural || el.type === TYPE.select) {
        selectors.add(el.value);
        Object.values(el.options).forEach(o => walk(o.value));
      }
    }
  };
  walk(parse(message, { ignoreTag: true }));
  return { plain: [...plain].filter(a => !selectors.has(a)), selectors: [...selectors] };
}

/** Param sets for one message: one per count when it has a plural. */
function paramSets(message: string): Record<string, unknown>[] {
  const { plain, selectors } = argumentsOf(message);
  const base = Object.fromEntries(plain.map(name => [name, `<${name}>`]));
  if (selectors.length === 0) {
    return [base];
  }
  return COUNTS.map(count => ({ ...base, ...Object.fromEntries(selectors.map(s => [s, count])) }));
}

const locales = getLocaleCodes();
const catalog = Object.fromEntries(locales.map(l => [l, readLocale(l)]));

describe.each(locales)('%s renders identically under i18next and vue-i18n', (locale) => {
  const vue = createI18n({
    legacy: false,
    locale,
    fallbackLocale: 'en',
    messageCompiler: icuMessageCompiler,
    messages: catalog,
    missingWarn: false,
    fallbackWarn: false,
  }).global;

  const next = i18next.createInstance();
  void next.use(ICU).init({
    initAsync: false,
    lng: locale,
    fallbackLng: 'en',
    resources: catalog,
    ns: Object.keys(catalog.en!),
    nsSeparator: false,
    interpolation: { escapeValue: false },
    returnNull: false,
  });

  it.each(Object.keys(catalog[locale]!))('%s', (ns) => {
    const messages = flatten(catalog[locale]![ns]!);
    let compared = 0;
    for (const [key, message] of Object.entries(messages)) {
      for (const params of paramSets(message)) {
        const fromVue = vue.t(`${ns}.${key}`, params);
        const fromNext = next.t(key, { ns, ...params });
        expect({ key, params, output: fromNext }).toEqual({ key, params, output: fromVue });
        // A missing key comes back as the key itself from both, which would match.
        expect(fromNext).not.toBe(key);
        expect(fromVue).not.toBe(`${ns}.${key}`);
        compared += 1;
      }
    }
    expect(compared).toBeGreaterThan(0);
  });
});

describe('the comparison renders real text', () => {
  it('picks Ukrainian CLDR plural forms in i18next', () => {
    const next = i18next.createInstance();
    void next.use(ICU).init({ initAsync: false, lng: 'uk', resources: { uk: catalog.uk! }, nsSeparator: false });
    expect([1, 2, 5, 21].map(count => next.t('bookGuides.chapters_count', { ns: 'content', count, n: String(count) })))
      .toEqual(['1 розділ', '2 розділи', '5 розділів', '21 розділ']);
  });
});
