import { describe, it, expect } from 'vitest';
import type { PassageNoteTag } from './api.js';
import { addPassageNoteTag, removePassageNoteTag, upsertPassageNoteTag } from './state.js';

const tag = (id: string, label: string, noteCount = 0): PassageNoteTag => ({
  id, label, color: '#000000', description: '', noteCount,
});

const tags = [tag('a', 'Apple', 3), tag('c', 'Cherry', 1)];

describe('passage note tag state', () => {
  it('adds and sorts', () => {
    expect(addPassageNoteTag(tags, tag('b', 'Banana'), 'label:ascending').map(t => t.id)).toEqual(['a', 'b', 'c']);
  });

  it('upserts, re-sorts and keeps the known noteCount', () => {
    const next = upsertPassageNoteTag(tags, tag('a', 'Zucchini', 0), 'label:ascending');
    expect(next.map(t => t.id)).toEqual(['c', 'a']);
    expect(next[1]).toMatchObject({ label: 'Zucchini', noteCount: 3 });
    expect(tags[0]!.label).toBe('Apple');
  });

  it('adds when upserting an unknown tag', () => {
    expect(upsertPassageNoteTag(tags, tag('b', 'Banana'), 'label:ascending').map(t => t.id)).toEqual(['a', 'b', 'c']);
  });

  it('removes by id', () => {
    expect(removePassageNoteTag(tags, 'a').map(t => t.id)).toEqual(['c']);
  });
});
