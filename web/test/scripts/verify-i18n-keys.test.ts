import { describe, expect, it } from 'vitest';
import { icuProblems, placeholders, verifyCatalog, type Catalog } from '../../scripts/i18n/verify-i18n-keys';

const good = (): Catalog => ({
  en: {
    common: { actions: { save: 'Save' }, greeting: 'Hi {name}' },
    email: { subject: 'Hello {{name}}' },
  },
  de: {
    common: { actions: { save: 'Speichern' }, greeting: 'Hallo {name}' },
    email: { subject: 'Hallo {{name}}' },
  },
});

describe('verifyCatalog', () => {
  it('accepts a matching catalog', () => {
    expect(verifyCatalog(good(), 'en')).toEqual([]);
  });

  it('reports a missing and an extra key', () => {
    const c = good();
    c.de!.common = { actions: { cancel: 'Abbrechen' }, greeting: 'Hallo {name}' };
    expect(verifyCatalog(c, 'en')).toEqual([
      'de/common.json: missing key actions.save',
      'de/common.json: extra key actions.cancel',
    ]);
  });

  it('reports missing and extra namespace files', () => {
    const c = good();
    delete c.de!.email;
    c.de!.stray = {};
    expect(verifyCatalog(c, 'en')).toEqual(['de: missing email.json', 'de: extra stray.json']);
  });

  it('reports empty and non-string messages', () => {
    const c = good();
    c.de!.common = { actions: { save: '  ' }, greeting: 3 };
    expect(verifyCatalog(c, 'en')).toEqual([
      'de/common.json: actions.save is empty',
      'de/common.json: greeting is not a string',
    ]);
  });

  it('reports placeholder names that differ from English', () => {
    const c = good();
    (c.de!.common as Record<string, unknown>).greeting = 'Hallo {nme}';
    expect(verifyCatalog(c, 'en')).toEqual(['de/common.json: greeting placeholders {nme} differ from en {name}']);
  });

  it('reports invalid ICU and missing plural categories', () => {
    const c = good();
    c.de!.common = { actions: { save: 'Speichern {' }, greeting: 'Hallo {name}' };
    c.uk = {
      common: { actions: { save: 'Зберегти' }, greeting: '{count, plural, one {Привіт {name}} other {Привіт {name}}}' },
      email: { subject: 'Привіт {{name}}' },
    };
    expect(verifyCatalog(c, 'en')).toEqual([
      'de/common.json: actions.save invalid ICU (EXPECT_ARGUMENT_CLOSING_BRACE)',
      'uk/common.json: greeting plural {count} lacks few, many',
    ]);
  });

  it('reads email placeholders as {{name}}', () => {
    const c = good();
    c.de!.email = { subject: 'Hallo {name}' };
    expect(verifyCatalog(c, 'en')).toEqual(['de/email.json: subject placeholders {} differ from en {name}']);
  });
});

describe('placeholders', () => {
  it('lists displayed names once each, sorted', () => {
    expect(placeholders('{b} and {a} and {b}', 'common')).toEqual(['a', 'b']);
  });

  it('leaves out a name used only as a plural selector', () => {
    expect(placeholders('{count, plural, one {{n} book} other {{n} books}}', 'content')).toEqual(['n']);
    expect(placeholders('{count, plural, one {{count} verse} other {{count} verses}}', 'common')).toEqual(['count']);
  });

  it('reads {{name}} in email only', () => {
    expect(placeholders('{name} {{other}}', 'email')).toEqual(['other']);
  });
});

describe('icuProblems', () => {
  it('accepts a complete plural', () => {
    expect(icuProblems('{count, plural, one {a} other {b}}', 'en')).toEqual([]);
    expect(icuProblems('{count, plural, one {a} few {b} many {c} other {c}}', 'uk')).toEqual([]);
  });

  it('does not require French many (millions only)', () => {
    expect(icuProblems('{count, plural, one {a} other {b}}', 'fr')).toEqual([]);
  });

  it('reports syntax errors and a missing other', () => {
    expect(icuProblems('Hello {name', 'en')[0]).toMatch(/^invalid ICU/);
    expect(icuProblems('{count, plural, one {a}}', 'en')[0]).toMatch(/^invalid ICU \(MISSING_OTHER_CLAUSE/);
  });

  it('reports CLDR categories the locale needs', () => {
    expect(icuProblems('{count, plural, one {a} other {b}}', 'uk')).toEqual(['plural {count} lacks few, many']);
  });
});
