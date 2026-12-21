import { describe, expect, it } from 'vitest';
import { makeVerseId } from './core/encoding.ts';
import {
  cropRangeToChapterSpan,
  extendVerseSelection,
  getChapterNotes,
  getChapterRange,
  getNotedVerses,
  groupPassageBlocks,
  verseSegmentsToText,
  verseSegmentsToRuns,
  verseSpanToRange,
} from './reader.ts';

const JOHN = 43;
const v = (chapter: number, verse: number) => makeVerseId(JOHN, chapter, verse);

describe('extendVerseSelection', () => {
  it('selects the first tapped verse', () => {
    expect(extendVerseSelection(null, 3)).toEqual([3, 3]);
  });

  it('stretches the selection to reach a verse outside it, either way', () => {
    expect(extendVerseSelection([3, 3], 6)).toEqual([3, 6]);
    expect(extendVerseSelection([3, 6], 1)).toEqual([1, 6]);
  });

  it('starts over from a verse inside the selection', () => {
    expect(extendVerseSelection([3, 6], 4)).toEqual([4, 4]);
  });

  it('clears a one-verse selection when it is tapped again', () => {
    expect(extendVerseSelection([4, 4], 4)).toBeNull();
  });
});

describe('chapter ranges', () => {
  it('covers the whole chapter', () => {
    expect(getChapterRange(JOHN, 3)).toEqual({ startVerseId: v(3, 1), endVerseId: v(3, 36) });
  });

  it('turns a span of verse numbers into verse ids', () => {
    expect(verseSpanToRange(JOHN, 3, [14, 15])).toEqual({ startVerseId: v(3, 14), endVerseId: v(3, 15) });
  });

  it('crops a range to the part inside the chapter', () => {
    expect(cropRangeToChapterSpan(JOHN, 3, { startVerseId: v(3, 14), endVerseId: v(3, 15) })).toEqual([14, 15]);
    expect(cropRangeToChapterSpan(JOHN, 3, { startVerseId: v(2, 20), endVerseId: v(3, 2) })).toEqual([1, 2]);
    expect(cropRangeToChapterSpan(JOHN, 3, { startVerseId: v(3, 30), endVerseId: v(4, 5) })).toEqual([30, 36]);
    expect(cropRangeToChapterSpan(JOHN, 3, { startVerseId: v(4, 1), endVerseId: v(4, 5) })).toBeNull();
  });
});

describe('getChapterNotes', () => {
  const notes = [
    { id: 'late', passages: [{ startVerseId: v(3, 16), endVerseId: v(3, 16) }] },
    { id: 'elsewhere', passages: [{ startVerseId: v(4, 1), endVerseId: v(4, 2) }] },
    {
      id: 'multi',
      passages: [
        { startVerseId: makeVerseId(4, 21, 8), endVerseId: makeVerseId(4, 21, 9) },
        { startVerseId: v(3, 14), endVerseId: v(3, 15) },
      ],
    },
    { id: 'early', passages: [{ startVerseId: v(3, 3), endVerseId: v(3, 8) }] },
  ];

  it('keeps notes that touch the chapter, in reading order, with their span there', () => {
    const result = getChapterNotes(notes, JOHN, 3);
    expect(result.map(r => [r.note.id, r.span])).toEqual([
      ['early', [3, 8]],
      ['multi', [14, 15]],
      ['late', [16, 16]],
    ]);
  });

  it('lists every verse a note covers', () => {
    expect([...getNotedVerses(getChapterNotes(notes, JOHN, 3))].sort((a, b) => a - b))
      .toEqual([3, 4, 5, 6, 7, 8, 14, 15, 16]);
  });
});

describe('passage text', () => {
  it('flattens verse segments to text', () => {
    expect(verseSegmentsToText([
      { kind: 'text', text: 'For God so loved ' },
      { kind: 'line_break' },
      { kind: 'text', text: 'the world', wordsOfJesus: true },
    ])).toBe('For God so loved the world');
  });

  it('keeps the words of Jesus as their own runs', () => {
    expect(verseSegmentsToRuns([
      { kind: 'text', text: 'Jesus answered, ' },
      { kind: 'text', text: 'Verily, ', wordsOfJesus: true },
      { kind: 'line_break' },
      { kind: 'text', text: 'verily.', wordsOfJesus: true },
    ])).toEqual([
      { text: 'Jesus answered, ', wordsOfJesus: false },
      { text: 'Verily, verily.', wordsOfJesus: true },
    ]);
  });

  it('starts a section at each heading and each new chapter', () => {
    const verse = (chapter: number, number: number, text: string) =>
      ({ type: 'verse' as const, chapter, number, segments: [{ kind: 'text' as const, text }] });
    const expected = (chapter: number, number: number, text: string) =>
      ({ chapter, number, text, runs: [{ text, wordsOfJesus: false }] });
    const sections = groupPassageBlocks([
      verse(2, 25, 'a'),
      { type: 'section_heading', chapter: 3, text: 'Jesus and Nicodemus' },
      verse(3, 1, 'b'),
      verse(3, 2, 'c'),
      verse(4, 1, 'd'),
    ]);
    expect(sections).toEqual([
      { heading: null, chapter: 2, verses: [expected(2, 25, 'a')] },
      { heading: 'Jesus and Nicodemus', chapter: 3, verses: [expected(3, 1, 'b'), expected(3, 2, 'c')] },
      { heading: null, chapter: 4, verses: [expected(4, 1, 'd')] },
    ]);
  });
});
