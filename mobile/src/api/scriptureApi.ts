import {
  fetchAllPassageNotesInRange,
  fetchScripturePassage,
  fetchWholePassage,
  type PassageBlock,
  type PassageNote,
  type PassageTranslation,
  type ScripturePassageChunk,
} from "@mybiblelog/shared";
import { httpClient } from "@/src/api/httpClient";

/** One chunk of text for a USFM reference (`JHN.3`), in the reader's version. */
export const fetchPassageChunk = (
  passage: string,
  bibleVersion?: string
): Promise<ScripturePassageChunk> => fetchScripturePassage(httpClient, { passage, bibleVersion });

/** A verse range's whole text, following the chunk cursor across chapters. */
export const fetchPassageText = (
  startVerseId: number,
  endVerseId: number,
  bibleVersion?: string
): Promise<{ blocks: PassageBlock[]; translation: PassageTranslation }> =>
  fetchWholePassage(httpClient, { startVerseId, endVerseId, bibleVersion });

/** Every note touching a verse range, sorted by passage. */
export const fetchNotesInRange = (
  startVerseId: number,
  endVerseId: number
): Promise<PassageNote[]> => fetchAllPassageNotesInRange(httpClient, { startVerseId, endVerseId });
