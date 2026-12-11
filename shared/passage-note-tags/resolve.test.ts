import { describe, it, expect } from 'vitest';
import { resolvePassageNoteTags, selectTagsByIds } from './resolve.js';

const tags = [
  { id: 'a', label: 'Alpha', color: '#111111' },
  { id: 'b', label: 'Beta' },
];

describe('selectTagsByIds', () => {
  it('returns matching tags in id order and drops unknown ids', () => {
    expect(selectTagsByIds(['b', 'x', 'a'], tags).map(t => t.id)).toEqual(['b', 'a']);
  });

  it('tolerates missing inputs', () => {
    expect(selectTagsByIds(undefined, tags)).toEqual([]);
    expect(selectTagsByIds(['a'], null)).toEqual([]);
  });
});

describe('resolvePassageNoteTags', () => {
  it('resolves label and colour, falling back to the default colour', () => {
    expect(resolvePassageNoteTags(['a', 'b'], tags, { defaultColor: 'gray' })).toEqual([
      { id: 'a', label: 'Alpha', color: '#111111' },
      { id: 'b', label: 'Beta', color: 'gray' },
    ]);
  });

  it('drops unknown ids unless keepUnknown is set', () => {
    expect(resolvePassageNoteTags(['x'], tags, { defaultColor: 'gray' })).toEqual([]);
    expect(resolvePassageNoteTags(['x'], tags, { defaultColor: 'gray', keepUnknown: true }))
      .toEqual([{ id: 'x', label: 'x', color: 'gray' }]);
  });

  it('uses the placeholder label while no tags are loaded', () => {
    expect(resolvePassageNoteTags(['a'], [], { defaultColor: 'gray', placeholderLabel: '—' }))
      .toEqual([{ id: 'a', label: '—', color: 'gray' }]);
  });
});
