import { describe, it, expect } from 'vitest';
import { Bible, locales } from '@mybiblelog/shared';
import { loadBookOverviews } from '~/helpers/bible-book-content';

const overviewFiles = import.meta.glob('../../app/helpers/bible-book-overviews/*.ts');

describe('bible book content', () => {
  it.each(locales.map(locale => locale.code))('has a non-empty overview for every book in %s', async (code) => {
    // loadBookOverviews falls back to English, so check the locale's own file exists
    expect(Object.keys(overviewFiles)).toContain(`../../app/helpers/bible-book-overviews/${code}.ts`);
    const overviews = await loadBookOverviews(code);
    expect(overviews).toHaveLength(Bible.getAllBooks().length);
    overviews.forEach((overview, i) => {
      expect(overview.trim().length, `${code} book ${i + 1}`).toBeGreaterThan(40);
    });
  });

  it('falls back to English for an unknown locale', async () => {
    expect(await loadBookOverviews('xx')).toEqual(await loadBookOverviews('en'));
  });
});
