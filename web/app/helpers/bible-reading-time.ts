import { Bible } from '@mybiblelog/shared';
import bibleBookWordCounts from '~/helpers/bible-book-word-counts';

// Average adult silent reading rate for non-fiction (Brysbaert, 2019,
// Journal of Memory and Language meta-analysis of 190 studies).
export const WORDS_PER_MINUTE = 238;

// Words per minute alone makes books of many short, self-contained chapters
// (above all Psalms, 150 separate poems) look far quicker than anyone reads them.
// A fixed pause per chapter, to reflect and to settle into the next one, keeps one
// formula for every book. At 1 minute the whole Bible comes to about 71 hours,
// close to Crossway's independent estimate of 74.5 hours for a typical reader.
export const MINUTES_PER_CHAPTER = 1;

export const getBookWordCount = (bookIndex: number): number => bibleBookWordCounts[bookIndex - 1] ?? 0;

const getBookExactMinutes = (bookIndex: number): number =>
  getBookWordCount(bookIndex) / WORDS_PER_MINUTE + Bible.getBookChapterCount(bookIndex) * MINUTES_PER_CHAPTER;

export const getBookReadingMinutes = (bookIndex: number): number =>
  Math.max(1, Math.round(getBookExactMinutes(bookIndex)));

/** Total words in the 66 common books (deuterocanonical books excluded). */
export const getTotalWordCount = (): number =>
  bibleBookWordCounts.slice(0, Bible.getBookCount()).reduce((sum, count) => sum + count, 0);

/** Total reading minutes for the 66 common books (deuterocanonical books excluded). */
export const getTotalReadingMinutes = (): number =>
  Array.from({ length: Bible.getBookCount() }, (_, i) => getBookExactMinutes(i + 1)).reduce((sum, m) => sum + m, 0);

export type ReadingTimeUnits = {
  hour: string;
  minute: string;
  /** Text between a number and its unit; Korean writes "2시간 30분", so it passes ''. Defaults to a space. */
  separator?: string;
};

const ENGLISH_UNITS: ReadingTimeUnits = { hour: 'hr', minute: 'min' };

/** "3 min", "45 min", "1 hr 5 min", "2 hr" (minutes rounded to the nearest 5 above an hour). */
export const formatReadingTime = (minutes: number, units: ReadingTimeUnits = ENGLISH_UNITS): string => {
  const sep = units.separator ?? ' ';
  if (minutes < 60) {
    return `${minutes}${sep}${units.minute}`;
  }
  const rounded = Math.round(minutes / 5) * 5;
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return rest ? `${hours}${sep}${units.hour} ${rest}${sep}${units.minute}` : `${hours}${sep}${units.hour}`;
};

/** Days needed to read a book at a given number of chapters per day. */
export const getDaysAtChaptersPerDay = (bookIndex: number, chaptersPerDay: number): number =>
  Math.ceil(Bible.getBookChapterCount(bookIndex) / chaptersPerDay);

/** Days needed to read a book at a given number of minutes per day. */
export const getDaysAtMinutesPerDay = (bookIndex: number, minutesPerDay: number): number =>
  Math.ceil(getBookExactMinutes(bookIndex) / minutesPerDay);
