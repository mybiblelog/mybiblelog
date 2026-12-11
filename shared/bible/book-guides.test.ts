import { describe, it, expect } from 'vitest';
import Bible from './index.js';
import bibleBookGuides, { formatKeyPassage, getBookGuide } from './book-guides.js';

describe('bible book guides', () => {
  it('has guide data for every book', () => {
    expect(bibleBookGuides).toHaveLength(Bible.getAllBooks().length);
    bibleBookGuides.forEach((guide) => {
      expect(guide.keyPassages.length).toBeGreaterThan(0);
    });
  });

  it('keeps every key passage within its book', () => {
    bibleBookGuides.forEach((guide, i) => {
      const book = i + 1;
      for (const ref of guide.keyPassages) {
        // "c", "c–c", "c:v–v" or "c:v–c:v"
        for (const point of ref.split('–')) {
          const [chapter, verse] = point.includes(':') ? point.split(':').map(Number) : [Number(point), undefined];
          const label = `${Bible.getBookName(book)} ${ref}`;
          if (verse === undefined && ref.includes(':')) {
            // the end of a "c:v–v" range is a verse in the starting chapter
            const startChapter = Number(ref.split(':')[0]);
            expect(chapter, label).toBeLessThanOrEqual(Bible.getChapterVerseCount(book, startChapter));
            continue;
          }
          expect(chapter, label).toBeGreaterThanOrEqual(1);
          expect(chapter, label).toBeLessThanOrEqual(Bible.getBookChapterCount(book));
          if (verse !== undefined) {
            expect(verse, label).toBeLessThanOrEqual(Bible.getChapterVerseCount(book, chapter!));
          }
        }
      }
    });
  });

  it('formats key passages with localized book names', () => {
    expect(formatKeyPassage(1, '1:1–2:3', 'en')).toBe('Genesis 1:1–2:3');
    expect(formatKeyPassage(19, '23', 'en')).toBe('Psalm 23');
    expect(formatKeyPassage(19, '23', 'de')).toBe('Psalm 23');
    expect(formatKeyPassage(43, '3:16', 'ko')).toBe(`${Bible.getBookName(43, 'ko')} 3:16`);
  });

  it('looks up a guide by 1-based book index', () => {
    expect(getBookGuide(1)).toBe(bibleBookGuides[0]);
    expect(getBookGuide(999)).toBeUndefined();
  });
});
