import type { HttpClient } from '../platform/http-client.ts';
import { formatUsfmReference } from './core/usfm.ts';
import type { PassageBlock, PassageTranslation, ScripturePassageChunk } from './scripture.ts';

/** The response's continuation cursor also carries the rest of the passage as USFM. */
type ChunkResponse = Omit<ScripturePassageChunk, 'next'> & {
  next: (ScripturePassageChunk['next'] & { passage?: string | null }) | null;
};

/**
 * Loads one chunk (at most one chapter) of passage text. `passage` is a USFM
 * reference such as `JHN.3` or `NUM.21.8-9`; follow `next` for the rest of a
 * passage that spans chapters.
 */
export const fetchScripturePassage = async (
  http: HttpClient,
  { passage, bibleVersion }: { passage: string; bibleVersion?: string },
): Promise<ChunkResponse> => {
  const params = new URLSearchParams({ passage });
  if (bibleVersion) { params.set('bibleVersion', bibleVersion); }
  const { data } = await http.get<ChunkResponse>(`/api/scripture/passage?${params.toString()}`);
  return data;
};

/** Upper bound on chunks one passage may load, so a bad cursor can't loop forever. */
const MAX_PASSAGE_CHUNKS = 20;

/**
 * Loads a whole passage by following the continuation cursor chapter by
 * chapter. The translation is the first chunk's; every chunk of one passage
 * comes from the same text.
 */
export const fetchWholePassage = async (
  http: HttpClient,
  { startVerseId, endVerseId, bibleVersion }: { startVerseId: number; endVerseId: number; bibleVersion?: string },
): Promise<{ blocks: PassageBlock[]; translation: PassageTranslation }> => {
  const first = formatUsfmReference(startVerseId, endVerseId);
  if (!first) { throw new Error('Invalid passage range'); }
  const blocks: PassageBlock[] = [];
  let translation: PassageTranslation | null = null;
  let passage: string | null = first;
  for (let i = 0; passage && i < MAX_PASSAGE_CHUNKS; i++) {
    const chunk: ChunkResponse = await fetchScripturePassage(http, { passage, bibleVersion });
    blocks.push(...chunk.blocks);
    translation ??= chunk.translation;
    const next = chunk.next;
    passage = next ? (next.passage ?? formatUsfmReference(next.startVerseId, next.endVerseId)) : null;
  }
  if (!translation) { throw new Error('Passage returned no text'); }
  return { blocks, translation };
};
