import type { PassageBlock, PassageVerseSegment } from './scripture.ts';
import type { VerseRange } from './core/encoding.ts';
import { makeVerseId, parseVerseId } from './core/encoding.ts';
import { getChapterVerseCount } from './core/metadata.ts';

/**
 * Pure helpers behind the in-app scripture reader, shared so web and mobile
 * select verses and place notes identically.
 */

/** An inclusive run of verse numbers within one chapter. */
export type VerseSpan = readonly [start: number, end: number];

/**
 * The selection after the reader taps `verse`: the first tap selects it,
 * tapping outside the selection stretches it to reach the tapped verse, and
 * tapping inside it starts over from that verse (or clears a one-verse
 * selection when that same verse is tapped again).
 */
export const extendVerseSelection = (current: VerseSpan | null, verse: number): VerseSpan | null => {
  if (!current) {
    return [verse, verse];
  }
  const [start, end] = current;
  if (verse >= start && verse <= end) {
    return start === end ? null : [verse, verse];
  }
  return [Math.min(start, verse), Math.max(end, verse)];
};

export const verseSpanToRange = (bookIndex: number, chapterIndex: number, span: VerseSpan): VerseRange => ({
  startVerseId: makeVerseId(bookIndex, chapterIndex, span[0]),
  endVerseId: makeVerseId(bookIndex, chapterIndex, span[1]),
});

export const getChapterRange = (bookIndex: number, chapterIndex: number): VerseRange =>
  verseSpanToRange(bookIndex, chapterIndex, [1, getChapterVerseCount(bookIndex, chapterIndex)]);

/** The part of `range` that falls in the given chapter, as verse numbers, or null when none does. */
export const cropRangeToChapterSpan = (
  bookIndex: number,
  chapterIndex: number,
  range: Readonly<VerseRange>,
): VerseSpan | null => {
  const chapter = getChapterRange(bookIndex, chapterIndex);
  if (range.endVerseId < chapter.startVerseId || range.startVerseId > chapter.endVerseId) {
    return null;
  }
  const start = range.startVerseId < chapter.startVerseId ? 1 : parseVerseId(range.startVerseId).verse;
  const end = range.endVerseId > chapter.endVerseId
    ? getChapterVerseCount(bookIndex, chapterIndex)
    : parseVerseId(range.endVerseId).verse;
  return [start, end];
};

export type ChapterNote<T> = {
  note: T;
  /** The verses this note covers in the chapter (its first passage that touches it). */
  span: VerseSpan;
};

/**
 * Notes that touch the chapter, each with the verses it covers there, in
 * reading order (by first verse, then by last).
 */
export const getChapterNotes = <T extends { passages: ReadonlyArray<Readonly<VerseRange>> }>(
  notes: readonly T[],
  bookIndex: number,
  chapterIndex: number,
): ChapterNote<T>[] => {
  const out: ChapterNote<T>[] = [];
  for (const note of notes) {
    for (const passage of note.passages) {
      const span = cropRangeToChapterSpan(bookIndex, chapterIndex, passage);
      if (span) {
        out.push({ note, span });
        break;
      }
    }
  }
  return out.sort((a, b) => a.span[0] - b.span[0] || a.span[1] - b.span[1]);
};

/** Verse numbers covered by at least one of the chapter's notes. */
export const getNotedVerses = (chapterNotes: ReadonlyArray<ChapterNote<unknown>>): Set<number> => {
  const verses = new Set<number>();
  for (const { span } of chapterNotes) {
    for (let verse = span[0]; verse <= span[1]; verse++) {
      verses.add(verse);
    }
  }
  return verses;
};

/** A verse's inline content as plain text; line breaks become spaces. */
export const verseSegmentsToText = (segments: readonly PassageVerseSegment[]): string =>
  segments
    .map(segment => (segment.kind === 'text' ? segment.text : ' '))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();

/** A stretch of a verse's text, flagged when it is the words of Jesus (red letters). */
export type ReaderTextRun = { text: string; wordsOfJesus: boolean };

/**
 * A verse's text as runs, merging neighbours that share the words-of-Jesus
 * flag. Line breaks become spaces; runs keep their own edge spaces so they
 * can be rendered back to back.
 */
export const verseSegmentsToRuns = (segments: readonly PassageVerseSegment[]): ReaderTextRun[] => {
  const runs: ReaderTextRun[] = [];
  for (const segment of segments) {
    const last = runs[runs.length - 1];
    if (segment.kind === 'line_break') {
      // A line break joins whatever run it falls in, so it can't split one.
      if (last) { last.text += ' '; }
      continue;
    }
    const text = segment.text;
    const wordsOfJesus = segment.wordsOfJesus === true;
    if (last && last.wordsOfJesus === wordsOfJesus) {
      last.text += text;
    }
    else {
      runs.push({ text, wordsOfJesus });
    }
  }
  const collapsed = runs.map(run => ({ ...run, text: run.text.replace(/\s+/g, ' ') }));
  if (collapsed.length) {
    collapsed[0]!.text = collapsed[0]!.text.trimStart();
    collapsed[collapsed.length - 1]!.text = collapsed[collapsed.length - 1]!.text.trimEnd();
  }
  return collapsed.filter(run => run.text.length > 0);
};

export type ReaderVerse = { chapter: number; number: number; text: string; runs: ReaderTextRun[] };

export type ReaderSection = {
  /** A section heading from the translation, when it has one here. */
  heading: string | null;
  chapter: number;
  verses: ReaderVerse[];
};

/**
 * Groups passage blocks into sections the reader lays out as paragraphs: a
 * new section starts at each translation heading and at each new chapter.
 */
export const groupPassageBlocks = (blocks: readonly PassageBlock[]): ReaderSection[] => {
  const sections: ReaderSection[] = [];
  let current: ReaderSection | null = null;
  for (const block of blocks) {
    if (block.type === 'section_heading') {
      current = { heading: block.text, chapter: block.chapter, verses: [] };
      sections.push(current);
      continue;
    }
    if (!current || current.chapter !== block.chapter) {
      current = { heading: null, chapter: block.chapter, verses: [] };
      sections.push(current);
    }
    current.verses.push({
      chapter: block.chapter,
      number: block.number,
      text: verseSegmentsToText(block.segments),
      runs: verseSegmentsToRuns(block.segments),
    });
  }
  return sections.filter(section => section.verses.length > 0);
};
