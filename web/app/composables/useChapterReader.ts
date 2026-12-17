import {
  Bible,
  fetchAllPassageNotesInRange,
  fetchScripturePassage,
  getChapterNotes,
  getChapterRange,
  getNotedVerses,
  groupPassageBlocks,
  type PassageNote,
  type PassageTranslation,
  type ReaderSection,
} from '@mybiblelog/shared';
import { useUserSettingsStore } from '~/stores/user-settings';

export type ChapterReaderStatus = 'loading' | 'ready' | 'error';

/**
 * Loads one chapter's text (in the user's preferred version, or the stand-in
 * the API serves for it) and every note that touches the chapter.
 */
export function useChapterReader(bookIndex: Ref<number>, chapterIndex: Ref<number>) {
  const http = useHttp();
  const userSettingsStore = useUserSettingsStore();

  const status = ref<ChapterReaderStatus>('loading');
  const sections = ref<ReaderSection[]>([]);
  const translation = ref<PassageTranslation | null>(null);
  const notes = ref<PassageNote[]>([]);

  const chapterNotes = computed(() => getChapterNotes(notes.value, bookIndex.value, chapterIndex.value));
  const notedVerses = computed(() => getNotedVerses(chapterNotes.value));

  // Guards against a slow response for a chapter the reader already left.
  let loadId = 0;

  async function reloadNotes(): Promise<void> {
    const id = loadId;
    const loaded = await fetchAllPassageNotesInRange(http, getChapterRange(bookIndex.value, chapterIndex.value));
    if (id === loadId) { notes.value = loaded; }
  }

  async function load(): Promise<void> {
    const id = ++loadId;
    status.value = 'loading';
    const passage = `${Bible.getBookUsfmCode(bookIndex.value)}.${chapterIndex.value}`;
    try {
      const [chunk] = await Promise.all([
        fetchScripturePassage(http, { passage, bibleVersion: userSettingsStore.settings.preferredBibleVersion }),
        reloadNotes(),
      ]);
      if (id !== loadId) { return; }
      sections.value = groupPassageBlocks(chunk.blocks);
      translation.value = chunk.translation;
      status.value = 'ready';
    }
    catch {
      if (id === loadId) { status.value = 'error'; }
    }
  }

  watch(
    [bookIndex, chapterIndex, () => userSettingsStore.settings.preferredBibleVersion],
    () => { void load(); },
    { immediate: true },
  );

  return { status, sections, translation, notes, chapterNotes, notedVerses, load, reloadNotes };
}
