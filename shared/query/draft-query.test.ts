import { describe, it, expect } from 'vitest';
import {
  applyDraftQuery,
  initDraftQuery,
  isDraftDirty,
  setDraftFields,
  syncDraftFromApplied,
} from './draft-query.js';

type Query = { limit: number; searchText: string; tags: string[] };

const normalize = (q: Partial<Query> | null | undefined): Query => {
  const src = q || {};
  return {
    limit: Number(src.limit ?? 10),
    searchText: src.searchText ?? '',
    tags: Array.isArray(src.tags) ? [...src.tags] : [],
  };
};

describe('draft query', () => {
  it('starts normalized and clean', () => {
    const state = initDraftQuery({ searchText: 'hi' }, normalize);
    expect(state.draft).toEqual({ limit: 10, searchText: 'hi', tags: [] });
    expect(isDraftDirty(state)).toBe(false);
  });

  it('is dirty after an edit and clean again once reverted', () => {
    const state = initDraftQuery<Query>({}, normalize);
    const edited = setDraftFields(state, { searchText: 'abc' });
    expect(isDraftDirty(edited)).toBe(true);
    expect(isDraftDirty(setDraftFields(edited, { searchText: '' }))).toBe(false);
    expect(state.draft.searchText).toBe('');
  });

  it('applies a normalized query and makes it the baseline', () => {
    const edited = setDraftFields(initDraftQuery<Query>({}, normalize), { limit: '20' as unknown as number });
    const { state, applied } = applyDraftQuery(edited, normalize);
    expect(applied).toEqual({ limit: 20, searchText: '', tags: [] });
    expect(isDraftDirty(state)).toBe(false);
  });

  it('follows the applied query only while the draft is clean', () => {
    const clean = initDraftQuery<Query>({}, normalize);
    expect(syncDraftFromApplied(clean, { searchText: 'new' }, normalize).draft.searchText).toBe('new');

    const dirty = setDraftFields(clean, { searchText: 'mine' });
    expect(syncDraftFromApplied(dirty, { searchText: 'new' }, normalize)).toBe(dirty);
  });
});
