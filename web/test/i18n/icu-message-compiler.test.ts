// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { createI18n } from 'vue-i18n';
import { mount } from '@vue/test-utils';
import { icuMessageCompiler } from '../../i18n/icu-message-compiler';

const messages = {
  en: {
    hello: 'Hello {name}',
    verse: '{count, plural, one {{count} verse} other {{count} verses}}',
    year: 'Since {year}',
    literal_pipe: 'Search | Filter | Sort',
    rich: 'Read the {link} first.',
  },
  fr: { verse: '{count, plural, one {{count} verset} other {{count} versets}}' },
  uk: { verse: '{count, plural, one {{count} вірш} few {{count} вірші} many {{count} віршів} other {{count} віршів}}' },
  ko: { verse: '{count}절' },
};

function setup(locale = 'en') {
  return createI18n({ legacy: false, locale, fallbackLocale: 'en', messageCompiler: icuMessageCompiler, messages });
}

describe('icuMessageCompiler', () => {
  it('interpolates named values', () => {
    expect(setup().global.t('hello', { name: 'Ann' })).toBe('Hello Ann');
  });

  it('picks CLDR plural categories per locale', () => {
    const counts = [0, 1, 2, 5, 11, 21];
    const render = (locale: string) => counts.map(count => setup(locale).global.t('verse', { count }));
    expect(render('en')).toEqual(['0 verses', '1 verse', '2 verses', '5 verses', '11 verses', '21 verses']);
    // French `one` covers 0.
    expect(render('fr')).toEqual(['0 verset', '1 verset', '2 versets', '5 versets', '11 versets', '21 versets']);
    expect(render('uk')).toEqual(['0 віршів', '1 вірш', '2 вірші', '5 віршів', '11 віршів', '21 вірш']);
    expect(render('ko')).toEqual(counts.map(c => `${c}절`));
  });

  it('renders plain numbers as vue-i18n did, without grouping', () => {
    expect(setup().global.t('year', { year: 2026 })).toBe('Since 2026');
    expect(setup().global.t('verse', { count: 1234 })).toBe('1234 verses');
  });

  it('treats | as text', () => {
    expect(setup().global.t('literal_pipe')).toBe('Search | Filter | Sort');
  });

  it('renders a missing value as empty, and a missing count as other', () => {
    expect(setup().global.t('hello')).toBe('Hello ');
    // A missing count is a call-site bug; it still renders, selecting `other`.
    expect(setup().global.t('verse')).toMatch(/ verses$/);
  });

  it('fills placeholders with slot VNodes in <i18n-t>', () => {
    const wrapper = mount({
      template: '<i18n-t keypath="rich" tag="p"><template #link><a href="/x">guide</a></template></i18n-t>',
    }, { global: { plugins: [setup()] } });
    expect(wrapper.html()).toBe('<p>Read the <a href="/x">guide</a> first.</p>');
  });

  it('reports invalid ICU through vue-i18n\'s compile-error handling', () => {
    const i18n = createI18n({ legacy: false, locale: 'en', messageCompiler: icuMessageCompiler, messages: { en: { bad: 'Oops {count, plural, one {x}' } } });
    expect(() => i18n.global.t('bad', { count: 1 })).toThrow(/Invalid ICU message "bad" \(en\): MISSING_OTHER_CLAUSE/);
  });

  it('compiles each (locale, message) once', () => {
    const i18n = setup();
    const spy = vi.spyOn(Intl, 'PluralRules');
    for (let i = 0; i < 5; i++) {
      i18n.global.t('verse', { count: i });
    }
    // The formatter (and its PluralRules) is built at most once for this message.
    expect(spy.mock.calls.length).toBeLessThanOrEqual(1);
    spy.mockRestore();
  });
});
