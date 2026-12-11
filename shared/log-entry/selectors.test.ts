import { describe, it, expect } from 'vitest';
import { hasLogEntriesOn, selectCurrentLogEntries, upsertById } from './selectors.js';

const entries = [{ id: 1, date: '2026-01-01' }, { id: 2, date: '2026-02-01' }];

describe('selectCurrentLogEntries', () => {
  it('keeps entries on or after the look-back date', () => {
    expect(selectCurrentLogEntries(entries, '2026-02-01').map(e => e.id)).toEqual([2]);
  });

  it('keeps everything when there is no look-back date', () => {
    expect(selectCurrentLogEntries(entries, '')).toEqual(entries);
    expect(selectCurrentLogEntries(entries, undefined)).not.toBe(entries);
  });
});

describe('hasLogEntriesOn', () => {
  it('checks for an entry on the date', () => {
    expect(hasLogEntriesOn(entries, '2026-01-01')).toBe(true);
    expect(hasLogEntriesOn(entries, '2026-01-02')).toBe(false);
  });
});

describe('upsertById', () => {
  it('replaces the matching element without mutating the input', () => {
    const next = upsertById(entries, { id: 1, date: '2026-03-01' });
    expect(next).toEqual([{ id: 1, date: '2026-03-01' }, { id: 2, date: '2026-02-01' }]);
    expect(entries[0]!.date).toBe('2026-01-01');
    expect(next[1]).toBe(entries[1]);
  });

  it('appends when no element matches', () => {
    expect(upsertById(entries, { id: 3, date: '2026-03-01' }).map(e => e.id)).toEqual([1, 2, 3]);
  });
});
