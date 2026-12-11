import {
  buildLogEntryActions,
  encodePassageNotesQueryToRoute,
  type LogEntryActionDescriptor,
} from '@mybiblelog/shared';
import { useDialogStore } from '~/stores/dialog';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useLogEntryEditorStore } from '~/stores/log-entry-editor';
import { usePassageNoteEditorStore } from '~/stores/passage-note-editor';
import { useToastStore } from '~/stores/toast';
import { useUserSettingsStore } from '~/stores/user-settings';

type IdLike = number | string;

type LogEntryLike = { id: IdLike; startVerseId: number; endVerseId: number };

export type LogEntryAction = { label: string; callback: () => void };

/**
 * Builds the shared action menu for a log entry (Open Bible / Continue Reading /
 * Take Note / View Notes / Edit / Delete), used by the log, today, and calendar
 * pages.
 *
 */
export function useLogEntryActions(options: { continueReading: boolean }) {
  const { t } = useTranslation('log', { keyPrefix: 'logEntryActions' });
  const { t: tc } = useTranslation('common');
  const router = useRouter();
  const localePath = useLocalePath();
  const { openPassageInBible } = useOpenInBible();
  const userSettingsStore = useUserSettingsStore();
  const logEntriesStore = useLogEntriesStore();
  const logEntryEditorStore = useLogEntryEditorStore();
  const passageNoteEditorStore = usePassageNoteEditorStore();
  const dialogStore = useDialogStore();
  const toastStore = useToastStore();

  function takeNote({ startVerseId, endVerseId }: LogEntryLike) {
    passageNoteEditorStore.openEditor({ passages: [{ startVerseId, endVerseId }], content: '' });
  }

  function viewNotes({ startVerseId, endVerseId }: LogEntryLike) {
    const query = encodePassageNotesQueryToRoute({
      filterPassageStartVerseId: startVerseId,
      filterPassageEndVerseId: endVerseId,
      offset: 0,
    });
    router.push({ path: localePath('notes'), query: query as Record<string, string | string[]> });
  }

  function edit(id: IdLike) {
    const entry = logEntriesStore.logEntries.find(e => e.id === id);
    if (!entry) { return; }
    const { date, startVerseId, endVerseId } = entry;
    logEntryEditorStore.openEditor({ id, date, startVerseId, endVerseId });
  }

  async function remove(id: IdLike) {
    const confirmed = await dialogStore.confirm({
      message: t('confirm_delete'),
      confirmButtonType: 'danger',
    });
    if (!confirmed) { return; }
    const success = await logEntriesStore.deleteLogEntry(id);
    if (!success) {
      toastStore.add({ type: 'error', text: t('delete_failed') });
    }
  }

  function toAction(entry: LogEntryLike, action: LogEntryActionDescriptor): LogEntryAction {
    switch (action.kind) {
    case 'openBible': return { label: tc('log_actions.open_bible'), callback: () => openPassageInBible(entry) };
    case 'continueReading': return { label: t('continue_reading'), callback: () => openPassageInBible(action.range) };
    case 'takeNote': return { label: tc('log_actions.take_note'), callback: () => takeNote(entry) };
    case 'viewNotes': return { label: tc('log_actions.view_notes'), callback: () => viewNotes(entry) };
    case 'edit': return { label: tc('actions.edit'), callback: () => edit(entry.id) };
    case 'delete': return { label: tc('actions.delete'), callback: () => remove(entry.id) };
    }
  }

  function actionsForLogEntry(entry: LogEntryLike): LogEntryAction[] {
    return buildLogEntryActions(entry, {
      continueReading: options.continueReading,
      includeDeuterocanonical: userSettingsStore.settings.includeDeuterocanonical,
    }).map(action => toAction(entry, action));
  }

  return { actionsForLogEntry };
}
