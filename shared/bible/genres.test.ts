import { describe, expect, it } from 'vitest';
import Bible from './index.js';
import { getBookGenre, getBookGroups } from './genres.js';

describe('getBookGenre', () => {
  it('assigns every book a genre', () => {
    for (const book of Bible.getAllBooks()) {
      expect(() => getBookGenre(book.bibleOrder)).not.toThrow();
    }
  });

  it('places books in their sections', () => {
    expect(getBookGenre(1)).toBe('law');
    expect(getBookGenre(19)).toBe('poetry');
    expect(getBookGenre(43)).toBe('gospels');
    expect(getBookGenre(44)).toBe('acts');
    expect(getBookGenre(58)).toBe('general_letters'); // Hebrews
    expect(getBookGenre(66)).toBe('revelation');
    expect(getBookGenre(67)).toBe('history'); // Tobit
    expect(getBookGenre(72)).toBe('poetry'); // Sirach
    expect(getBookGenre(73)).toBe('major_prophets'); // Baruch
  });
});

describe('getBookGroups', () => {
  const flatten = (groups: ReturnType<typeof getBookGroups>) =>
    groups.flatMap(g => g.runs.flatMap(r => r.books.map(b => b.value)));

  it('splits the common canon into testaments and genre runs in canonical order', () => {
    const groups = getBookGroups('en', false);
    expect(groups.map(g => g.testament)).toEqual(['old', 'new']);
    expect(groups[0]!.runs.map(r => r.genre)).toEqual(['law', 'history', 'poetry', 'major_prophets', 'minor_prophets']);
    expect(groups[1]!.runs.map(r => r.genre)).toEqual(['gospels', 'acts', 'pauline_letters', 'general_letters', 'revelation']);
    expect(flatten(groups)).toEqual(Bible.getBooksForCanon(false).map(b => b.bibleOrder));
    expect(groups[0]!.runs[0]!.books[0]).toEqual({ value: 1, label: 'Genesis', deuterocanonical: false });
  });

  it('interleaves deuterocanonical books without breaking genre runs', () => {
    const groups = getBookGroups('en', true);
    expect(flatten(groups)).toEqual(Bible.getBooksForCanon(true).map(b => b.bibleOrder));
    expect(groups[0]!.runs.map(r => r.genre)).toEqual(['law', 'history', 'poetry', 'major_prophets', 'minor_prophets']);
  });

  it('can always include a specific hidden book', () => {
    const values = flatten(getBookGroups('en', false, [67]));
    expect(values).toContain(67);
    expect(values).not.toContain(68);
  });
});
