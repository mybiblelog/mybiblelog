import { describe, it, expect } from 'vitest';
import bibleBookWordCounts from '~/helpers/bible-book-word-counts';
import {
  formatReadingTime,
  getBookReadingMinutes,
  getBookWordCount,
  getDaysAtChaptersPerDay,
  getDaysAtMinutesPerDay,
  getTotalReadingMinutes,
} from '~/helpers/bible-reading-time';

describe('bible reading time', () => {
  it('has a word count for every book', () => {
    expect(bibleBookWordCounts).toHaveLength(77);
    bibleBookWordCounts.forEach(count => expect(count).toBeGreaterThan(0));
    expect(getBookWordCount(0)).toBe(0);
    expect(getBookWordCount(67)).toBeGreaterThan(0);
    expect(getBookWordCount(78)).toBe(0);
  });

  it('estimates reading minutes at 238 words per minute plus 1 minute per chapter', () => {
    // Genesis: 50 chapters
    expect(getBookReadingMinutes(1)).toBe(Math.round(getBookWordCount(1) / 238 + 50));
    // Psalms: 150 short chapters add 2.5 hours to the word-based time
    expect(getBookReadingMinutes(19)).toBe(Math.round(getBookWordCount(19) / 238 + 150));
    expect(formatReadingTime(getBookReadingMinutes(19))).toBe('5 hr 15 min');
    // very short books still take at least a minute
    expect(getBookReadingMinutes(64)).toBeGreaterThanOrEqual(1);
    // the total covers only the 66 common books
    expect(Math.round(getTotalReadingMinutes() / 60)).toBe(71);
  });

  it('formats reading time', () => {
    expect(formatReadingTime(3)).toBe('3 min');
    expect(formatReadingTime(59)).toBe('59 min');
    expect(formatReadingTime(60)).toBe('1 hr');
    expect(formatReadingTime(148)).toBe('2 hr 30 min');
    expect(formatReadingTime(121)).toBe('2 hr');
    expect(formatReadingTime(65, { hour: 'Std.', minute: 'Min.' })).toBe('1 Std. 5 Min.');
    expect(formatReadingTime(150, { hour: '시간', minute: '분', separator: '' })).toBe('2시간 30분');
  });

  it('computes days at a reading pace', () => {
    expect(getDaysAtChaptersPerDay(1, 1)).toBe(50);
    expect(getDaysAtChaptersPerDay(1, 3)).toBe(17);
    expect(getDaysAtMinutesPerDay(1, 10)).toBe(Math.ceil((getBookWordCount(1) / 238 + 50) / 10));
  });
});
