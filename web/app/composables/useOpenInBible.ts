import { Bible, bibleAppNames, bibleVersionNames, type ReadingLink } from '@mybiblelog/shared';
import { useUserSettingsStore } from '~/stores/user-settings';
import { useJustOpenedStore } from '~/stores/just-opened';
import { useToastStore } from '~/stores/toast';

/** A native app that can't open here is the same every time: say so once per page load. */
let toldAppUnavailable = false;

/**
 * Opens the user's preferred Bible reading site in a new tab, then prompts
 * the user to log their reading when they return to the app. When the link
 * can't open the reader's own app and translation, a toast says what opened
 * instead, so a translation is never swapped silently.
 */
export function useOpenInBible() {
  const userSettingsStore = useUserSettingsStore();
  const justOpenedStore = useJustOpenedStore();
  const toastStore = useToastStore();
  const { t } = useI18n({ useScope: 'global' });

  function announceSubstitution(link: ReadingLink) {
    const { substitution } = link;
    if (!substitution) { return; }
    if (substitution.reason === 'app-unavailable-on-platform') {
      if (toldAppUnavailable) { return; }
      toldAppUnavailable = true;
    }
    const params = {
      app: bibleAppNames[substitution.requestedApp],
      version: bibleVersionNames[substitution.requestedVersion],
      substitute: bibleAppNames[link.app],
      substitute_version: bibleVersionNames[link.version],
    };
    const key = {
      'version-unsupported': 'reading_link.version_unsupported',
      'app-unavailable-on-platform': 'reading_link.app_unavailable',
      'version-unavailable': 'reading_link.version_unavailable',
    }[substitution.reason];
    // TECH-DEBT(legacy-unsupported-reading-pairs): only pairs saved before the
    // server checked them reach 'version-unsupported'.
    toastStore.add({ type: 'warning', text: t(key, params) });
  }

  function openReadingUrl(bookIndex: number, chapterIndex: number) {
    const link = userSettingsStore.getReadingLink(bookIndex, chapterIndex);
    window.open(link.url, '_blank', 'noopener,noreferrer');
    announceSubstitution(link);
  }

  function openChapterInBible(bookIndex: number, chapterIndex: number) {
    openReadingUrl(bookIndex, chapterIndex);
    const chapterVerseCount = Bible.getChapterVerseCount(bookIndex, chapterIndex);
    justOpenedStore.openPrompt(
      Bible.makeVerseId(bookIndex, chapterIndex, 1),
      Bible.makeVerseId(bookIndex, chapterIndex, chapterVerseCount),
    );
  }

  function openPassageInBible(passage: { startVerseId: number; endVerseId: number }) {
    const { book, chapter } = Bible.parseVerseId(passage.startVerseId);
    openReadingUrl(book, chapter);
    justOpenedStore.openPrompt(passage.startVerseId, passage.endVerseId);
  }

  return { openChapterInBible, openPassageInBible };
}
