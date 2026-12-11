import { describe, it, expect } from 'vitest';
import { applyPassageNotesQueryUpdate } from './query-state.js';
import { defaultPassageNotesQuery } from './route-query.js';

describe('applyPassageNotesQueryUpdate', () => {
  it('applies set fields and resets the offset', () => {
    const query = { ...defaultPassageNotesQuery(), offset: 20 };
    const next = applyPassageNotesQueryUpdate(query, { searchText: 'grace', filterTags: ['a'] });
    expect(next).toMatchObject({ searchText: 'grace', filterTags: ['a'], offset: 0 });
    expect(query.offset).toBe(20);
  });

  it('keeps an offset the update names', () => {
    expect(applyPassageNotesQueryUpdate(defaultPassageNotesQuery(), { offset: 30 }).offset).toBe(30);
  });

  it('ignores undefined and unknown fields, and an empty update changes nothing', () => {
    const query = { ...defaultPassageNotesQuery(), offset: 10 };
    expect(applyPassageNotesQueryUpdate(query, {})).toEqual(query);
    expect(applyPassageNotesQueryUpdate(query, { searchText: undefined, bogus: 1 } as never).searchText).toBe('');
  });

  it('does not share the tag array with its input', () => {
    const tags = ['a'];
    const next = applyPassageNotesQueryUpdate(defaultPassageNotesQuery(), { filterTags: tags });
    tags.push('b');
    expect(next.filterTags).toEqual(['a']);
  });
});
