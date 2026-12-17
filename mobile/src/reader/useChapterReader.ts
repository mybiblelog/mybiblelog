import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bible,
  getChapterNotes,
  getChapterRange,
  getNotedVerses,
  groupPassageBlocks,
  type PassageNote,
  type PassageTranslation,
  type ReaderSection,
} from "@mybiblelog/shared";
import { fetchNotesInRange, fetchPassageChunk } from "@/src/api/scriptureApi";
import { reportHandledError } from "@/src/observability/sentry";
import { useNotesRevision } from "@/src/stores/passageNotes";

export type ChapterReaderStatus = "loading" | "ready" | "error";

/**
 * Loads one chapter's text (in the reader's preferred version, or the stand-in
 * the API serves for it) and every note touching the chapter. Mirrors web
 * `useChapterReader`. Notes refetch whenever the notes store's revision moves,
 * so a note saved or edited from anywhere shows up in the drawer. Callers key
 * the component per chapter, so a new chapter starts from "loading".
 */
export function useChapterReader(
  bookIndex: number,
  chapterIndex: number,
  bibleVersion: string | undefined
) {
  const [status, setStatus] = useState<ChapterReaderStatus>("loading");
  const [sections, setSections] = useState<ReaderSection[]>([]);
  const [translation, setTranslation] = useState<PassageTranslation | null>(null);
  const [notes, setNotes] = useState<PassageNote[]>([]);
  const revision = useNotesRevision();
  // Guards against a slow response for a chapter the reader already left.
  const loadId = useRef(0);

  const reloadNotes = useCallback(async () => {
    const id = loadId.current;
    const { startVerseId, endVerseId } = getChapterRange(bookIndex, chapterIndex);
    const loaded = await fetchNotesInRange(startVerseId, endVerseId);
    if (id === loadId.current) setNotes(loaded);
  }, [bookIndex, chapterIndex]);

  // TECH-DEBT(reader-offline-text): text is fetched every time; nothing is cached on device.
  // State is only set after the awaits, so the mount effect never sets it synchronously.
  const fetchChapter = useCallback(
    async (id: number) => {
      const passage = `${Bible.getBookUsfmCode(bookIndex)}.${chapterIndex}`;
      try {
        const [chunk] = await Promise.all([
          fetchPassageChunk(passage, bibleVersion),
          reloadNotes(),
        ]);
        if (id !== loadId.current) return;
        setSections(groupPassageBlocks(chunk.blocks));
        setTranslation(chunk.translation);
        setStatus("ready");
      } catch (err) {
        reportHandledError(err, { op: "reader.loadChapter" });
        if (id === loadId.current) setStatus("error");
      }
    },
    [bookIndex, chapterIndex, bibleVersion, reloadNotes]
  );

  useEffect(() => {
    void fetchChapter(++loadId.current);
  }, [fetchChapter]);

  const reload = useCallback(() => {
    setStatus("loading");
    void fetchChapter(++loadId.current);
  }, [fetchChapter]);

  // Skip the first run: `load` already fetched notes for this chapter.
  const seenRevision = useRef(revision);
  useEffect(() => {
    if (seenRevision.current === revision) return;
    seenRevision.current = revision;
    reloadNotes().catch((err: unknown) => reportHandledError(err, { op: "reader.reloadNotes" }));
  }, [revision, reloadNotes]);

  const chapterNotes = useMemo(
    () => getChapterNotes(notes, bookIndex, chapterIndex),
    [notes, bookIndex, chapterIndex]
  );
  const notedVerses = useMemo(() => getNotedVerses(chapterNotes), [chapterNotes]);

  return { status, sections, translation, chapterNotes, notedVerses, reload };
}
