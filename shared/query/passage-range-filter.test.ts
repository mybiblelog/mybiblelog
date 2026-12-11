import { describe, it, expect } from 'vitest';
import { filterFieldsFromPassageRange, passageRangeFromFilter } from './passage-range-filter.js';

describe('passage range filter', () => {
  it('maps both fields to a range', () => {
    expect(passageRangeFromFilter({ filterPassageStartVerseId: 101001001, filterPassageEndVerseId: 101001005 }))
      .toEqual({ startVerseId: 101001001, endVerseId: 101001005 });
  });

  it('is null when either end is unset', () => {
    expect(passageRangeFromFilter({ filterPassageStartVerseId: 101001001, filterPassageEndVerseId: 0 })).toBeNull();
    expect(passageRangeFromFilter({})).toBeNull();
  });

  it('maps a range back to fields and null to cleared fields', () => {
    expect(filterFieldsFromPassageRange({ startVerseId: 1, endVerseId: 2 }))
      .toEqual({ filterPassageStartVerseId: 1, filterPassageEndVerseId: 2 });
    expect(filterFieldsFromPassageRange(null)).toEqual({ filterPassageStartVerseId: 0, filterPassageEndVerseId: 0 });
  });
});
