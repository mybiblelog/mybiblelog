import { describe, it, expect } from 'vitest';
import Bible from '../bible/index.js';
import { buildLogEntryActions, getContinueReadingRange } from './actions.js';

const genesis1 = { startVerseId: Bible.makeVerseId(1, 1, 1), endVerseId: Bible.getLastBookChapterVerseId(1, 1) };
const revelationEnd = Bible.getLastBookChapterVerseId(66, 22);

describe('getContinueReadingRange', () => {
  it('runs from the next verse to the end of its chapter', () => {
    expect(getContinueReadingRange(Bible.makeVerseId(1, 1, 10), false)).toEqual({
      startVerseId: Bible.makeVerseId(1, 1, 11),
      endVerseId: Bible.getLastBookChapterVerseId(1, 1),
    });
    expect(getContinueReadingRange(genesis1.endVerseId, false)!.startVerseId).toBe(Bible.makeVerseId(1, 2, 1));
  });

  it('is null at the final verse', () => {
    expect(getContinueReadingRange(revelationEnd, false)).toBeNull();
  });
});

describe('buildLogEntryActions', () => {
  const kinds = (actions: Array<{ kind: string }>) => actions.map(a => a.kind);

  it('lists the actions in menu order, with continue reading when asked', () => {
    expect(kinds(buildLogEntryActions(genesis1, { continueReading: true, includeDeuterocanonical: false })))
      .toEqual(['openBible', 'continueReading', 'takeNote', 'viewNotes', 'edit', 'delete']);
  });

  it('omits continue reading when not asked or at the final verse', () => {
    expect(kinds(buildLogEntryActions(genesis1, { continueReading: false, includeDeuterocanonical: false })))
      .not.toContain('continueReading');
    const last = { startVerseId: revelationEnd, endVerseId: revelationEnd };
    expect(kinds(buildLogEntryActions(last, { continueReading: true, includeDeuterocanonical: false })))
      .not.toContain('continueReading');
  });
});
