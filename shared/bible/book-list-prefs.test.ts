import { describe, it, expect } from 'vitest';
import { DEFAULT_BOOK_LIST_PREFS, normalizeBookListPrefs } from './book-list-prefs.js';

describe('normalizeBookListPrefs', () => {
  it('keeps valid values', () => {
    expect(normalizeBookListPrefs({ testament: 'new', sortOrder: 'alphabetical' }))
      .toEqual({ testament: 'new', sortOrder: 'alphabetical' });
  });

  it('falls back per field for unknown values', () => {
    expect(normalizeBookListPrefs({ testament: 'apocrypha', sortOrder: 'alphabetical' }))
      .toEqual({ testament: 'all', sortOrder: 'alphabetical' });
  });

  it('returns the defaults for non-objects', () => {
    expect(normalizeBookListPrefs(null)).toEqual(DEFAULT_BOOK_LIST_PREFS);
    expect(normalizeBookListPrefs('nope')).toEqual(DEFAULT_BOOK_LIST_PREFS);
  });
});
