import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HttpClient } from '../platform/http-client.ts';
import { makeVerseId } from './core/encoding.ts';
import { fetchScripturePassage, fetchWholePassage } from './api.ts';

const mockedHttpClient = { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() };
const http = mockedHttpClient as unknown as HttpClient;
const translation = { name: 'Berean Standard Bible', licenseUrl: '', requestedVersion: 'NIV', isSubstitute: true };
const verse = (chapter: number, number: number) =>
  ({ type: 'verse' as const, chapter, number, segments: [{ kind: 'text' as const, text: `${chapter}:${number}` }] });

describe('scripture api', () => {
  beforeEach(() => { vi.resetAllMocks(); });

  it('requests a passage by USFM reference and version', async () => {
    mockedHttpClient.get.mockResolvedValue({ data: { blocks: [], translation, next: null } });
    await fetchScripturePassage(http, { passage: 'JHN.3', bibleVersion: 'NIV' });
    expect(mockedHttpClient.get).toHaveBeenCalledWith('/api/scripture/passage?passage=JHN.3&bibleVersion=NIV');
  });

  it('follows the continuation cursor to load a passage that spans chapters', async () => {
    mockedHttpClient.get
      .mockResolvedValueOnce({ data: { blocks: [verse(2, 25)], translation, next: { startVerseId: makeVerseId(43, 3, 1), endVerseId: makeVerseId(43, 3, 2), passage: 'JHN.3.1-2' } } })
      .mockResolvedValueOnce({ data: { blocks: [verse(3, 1), verse(3, 2)], translation, next: null } });
    const result = await fetchWholePassage(http, { startVerseId: makeVerseId(43, 2, 25), endVerseId: makeVerseId(43, 3, 2) });
    expect(mockedHttpClient.get).toHaveBeenNthCalledWith(1, '/api/scripture/passage?passage=JHN.2.25-3.2');
    expect(mockedHttpClient.get).toHaveBeenNthCalledWith(2, '/api/scripture/passage?passage=JHN.3.1-2');
    expect(result.blocks.map(b => b.type === 'verse' && b.number)).toEqual([25, 1, 2]);
    expect(result.translation).toEqual(translation);
  });
});
