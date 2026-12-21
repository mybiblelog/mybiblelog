import { describe, expect, it } from 'vitest';
import { ref } from 'vue';
import { createTranslator } from '~/helpers/translator';

const messages: Record<string, Record<string, string>> = {
  en: { 'log.logPage.title': 'Log', 'log.logPage.only_en': 'English only' },
  de: { 'log.logPage.title': 'Protokoll' },
};

const fakeI18n = (locale = 'de') => {
  const loc = ref(locale);
  return {
    locale: loc,
    t: (key: string, params?: Record<string, unknown>) =>
      messages[loc.value]?.[key] ?? messages.en?.[key] ?? `${key}${params && Object.keys(params).length ? JSON.stringify(params) : ''}`,
    te: (key: string, l?: string) => key in (messages[l ?? loc.value] ?? {}),
  };
};

describe('createTranslator', () => {
  it('resolves keys under ns and keyPrefix', () => {
    const tr = createTranslator(fakeI18n(), { ns: 'log', keyPrefix: 'logPage' });
    expect(tr.t('title')).toBe('Protokoll');
    expect(tr.te?.('title')).toBe(true);
  });

  it('uses full keys without ns', () => {
    expect(createTranslator(fakeI18n()).t('log.logPage.title')).toBe('Protokoll');
  });

  it('treats keys only the fallback locale has as present', () => {
    const tr = createTranslator(fakeI18n(), { ns: 'log', keyPrefix: 'logPage' });
    expect(tr.te?.('only_en')).toBe(true);
    expect(tr.te?.('missing')).toBe(false);
  });

  it('reads the locale live', () => {
    const i18n = fakeI18n('de');
    const tr = createTranslator(i18n);
    i18n.locale.value = 'uk';
    expect(tr.locale).toBe('uk');
  });
});
