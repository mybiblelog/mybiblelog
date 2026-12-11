import { describe, expect, it } from 'vitest';
import Bible from '../bible/index.js';
import {
  backToBooks,
  clearVerses,
  emptyPassagePicker,
  fromRange,
  isSameRange,
  openBook,
  pickChapter,
  selectVerseRange,
  selectWholeBook,
  setEndVerse,
  setStartVerse,
  tapStripChapter,
  tapVerse,
  toRange,
  toggleThrough,
} from './passage-picker.js';

const GENESIS = 1;
const RUTH = 8;
const PSALMS = 19;
const JOHN = 43;
const JUDE = 65;
const TOBIT = 67;

const id = Bible.makeVerseId;
const range = (book: number, sc: number, sv: number, ec: number, ev: number) => ({
  startVerseId: id(book, sc, sv),
  endVerseId: id(book, ec, ev),
});
const display = (state: ReturnType<typeof emptyPassagePicker>) => {
  const r = toRange(state);
  return r ? Bible.displayVerseRange(r.startVerseId, r.endVerseId, 'en') : null;
};

describe('passage picker', () => {
  it('starts on the book list with nothing selected', () => {
    const state = emptyPassagePicker();
    expect(state.screen).toBe('books');
    expect(toRange(state)).toBeNull();
  });

  it('opens a multi-chapter book on its chapter grid with nothing selected', () => {
    const state = openBook(emptyPassagePicker(), JOHN);
    expect(state.screen).toBe('chapters');
    expect(toRange(state)).toBeNull();
  });

  it('opens a one-chapter book on its verses with the whole chapter selected', () => {
    const state = openBook(emptyPassagePicker(), JUDE);
    expect(state.screen).toBe('passage');
    expect(toRange(state)).toEqual(range(JUDE, 1, 1, 1, 25));
  });

  it('selects a whole chapter as soon as it is picked', () => {
    const state = pickChapter(openBook(emptyPassagePicker(), JOHN), 3);
    expect(state.screen).toBe('passage');
    expect(display(state)).toBe('John 3');
  });

  it('selects the whole book', () => {
    const state = selectWholeBook(openBook(emptyPassagePicker(), RUTH));
    expect(state.wholeBook).toBe(true);
    expect(toRange(state)).toEqual(range(RUTH, 1, 1, 4, 22));
  });

  it('narrows to a single verse, then a range, and clears on a repeat tap', () => {
    let state = pickChapter(openBook(emptyPassagePicker(), JOHN), 3);
    state = tapVerse(state, 16);
    expect(state.versePending).toBe(true);
    expect(display(state)).toBe('John 3:16');

    const ranged = tapVerse(state, 21);
    expect(ranged.versePending).toBe(false);
    expect(display(ranged)).toBe('John 3:16-21');

    // Tapping the second verse first still orders the range.
    expect(display(tapVerse(tapVerse(pickChapter(openBook(emptyPassagePicker(), JOHN), 3), 21), 16))).toBe('John 3:16-21');

    const cleared = tapVerse(state, 16);
    expect(cleared.startVerse).toBeNull();
    expect(display(cleared)).toBe('John 3');
  });

  it('starts a fresh single verse when tapping after a finished range', () => {
    let state = pickChapter(openBook(emptyPassagePicker(), JOHN), 3);
    state = tapVerse(tapVerse(state, 1), 5);
    state = tapVerse(state, 10);
    expect(display(state)).toBe('John 3:10');
    expect(state.versePending).toBe(true);
  });

  it('switches chapter from the strip and resets the verses', () => {
    let state = tapVerse(pickChapter(openBook(emptyPassagePicker(), JOHN), 3), 16);
    state = tapStripChapter(state, 4);
    expect(display(state)).toBe('John 4');
    expect(state.versePending).toBe(false);
  });

  it('makes a chapter range with Through…', () => {
    let state = pickChapter(openBook(emptyPassagePicker(), GENESIS), 3);
    state = toggleThrough(state);
    expect(state.extending).toBe(true);
    state = tapStripChapter(state, 5);
    expect(state.extending).toBe(false);
    expect(display(state)).toBe('Genesis 3-5');

    // Extending backwards orders the range too.
    const back = tapStripChapter(toggleThrough(pickChapter(openBook(emptyPassagePicker(), GENESIS), 5)), 3);
    expect(display(back)).toBe('Genesis 3-5');
  });

  it('sets start and end verses across chapters', () => {
    let state = pickChapter(openBook(emptyPassagePicker(), JOHN), 3);
    state = tapStripChapter(toggleThrough(state), 4);
    state = setStartVerse(state, 16);
    state = setEndVerse(state, 12);
    expect(toRange(state)).toEqual(range(JOHN, 3, 16, 4, 12));
  });

  it('selects a range in one step, as a mouse drag does', () => {
    const state = selectVerseRange(pickChapter(openBook(emptyPassagePicker(), PSALMS), 119), 112, 105);
    expect(toRange(state)).toEqual(range(PSALMS, 119, 105, 119, 112));
  });

  it('resets to whole chapters', () => {
    const state = clearVerses(tapVerse(pickChapter(openBook(emptyPassagePicker(), JOHN), 3), 16));
    expect(display(state)).toBe('John 3');
  });

  it('goes back to the book list keeping the book for highlighting', () => {
    const state = backToBooks(pickChapter(openBook(emptyPassagePicker(), JOHN), 3));
    expect(state.screen).toBe('books');
    expect(state.book).toBe(JOHN);
  });

  describe('fromRange', () => {
    it('opens on the book list for no value', () => {
      expect(fromRange(null)).toEqual(emptyPassagePicker());
    });

    it('opens a whole book on its chapter grid with Whole book on', () => {
      const state = fromRange(range(RUTH, 1, 1, 4, 22));
      expect(state.screen).toBe('chapters');
      expect(state.wholeBook).toBe(true);
    });

    it('opens a whole chapter on the passage screen with no explicit verses', () => {
      const state = fromRange(range(JOHN, 3, 1, 3, 36));
      expect(state).toMatchObject({ screen: 'passage', startChapter: 3, endChapter: 3, startVerse: null, endVerse: null });
    });

    it('opens a chapter range with whole chapters', () => {
      const state = fromRange(range(GENESIS, 1, 1, 3, 24));
      expect(state).toMatchObject({ startChapter: 1, endChapter: 3, startVerse: null, endVerse: null });
    });

    it('keeps explicit verses', () => {
      expect(fromRange(range(PSALMS, 119, 105, 119, 112))).toMatchObject({ startChapter: 119, startVerse: 105, endVerse: 112 });
      expect(fromRange(range(JOHN, 3, 16, 4, 12))).toMatchObject({ startChapter: 3, endChapter: 4, startVerse: 16, endVerse: 12 });
    });

    it('opens a one-chapter book on its verses', () => {
      expect(fromRange(range(JUDE, 1, 1, 1, 25))).toMatchObject({ screen: 'passage', startChapter: 1, startVerse: null });
      expect(fromRange(range(JUDE, 1, 20, 1, 25))).toMatchObject({ screen: 'passage', startVerse: 20, endVerse: 25 });
    });

    it('round-trips every shape', () => {
      const samples = [
        range(JOHN, 3, 1, 3, 36),
        range(GENESIS, 1, 1, 3, 24),
        range(JOHN, 3, 16, 3, 21),
        range(JOHN, 3, 16, 4, 12),
        range(RUTH, 1, 1, 4, 22),
        range(JUDE, 1, 20, 1, 25),
        range(PSALMS, 119, 105, 119, 112),
        range(TOBIT, 2, 1, 2, Bible.getChapterVerseCount(TOBIT, 2)),
      ];
      for (const sample of samples) {
        expect(toRange(fromRange(sample))).toEqual(sample);
      }
    });
  });

  it('compares ranges', () => {
    expect(isSameRange(range(JOHN, 3, 1, 3, 36), range(JOHN, 3, 1, 3, 36))).toBe(true);
    expect(isSameRange(range(JOHN, 3, 1, 3, 36), range(JOHN, 3, 1, 3, 35))).toBe(false);
    expect(isSameRange(null, range(JOHN, 3, 1, 3, 36))).toBe(false);
  });
});
