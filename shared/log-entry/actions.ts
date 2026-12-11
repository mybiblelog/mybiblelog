import Bible from '../bible/index.js';

type VerseRange = { startVerseId: number; endVerseId: number };

/** Every log-entry action, in the order menus show them. */
export const LOG_ENTRY_ACTION_KINDS = ['openBible', 'continueReading', 'takeNote', 'viewNotes', 'edit', 'delete'] as const;

export type LogEntryActionKind = typeof LOG_ENTRY_ACTION_KINDS[number];

/**
 * One item of a log entry's action menu. Each app maps `kind` to its own label,
 * icon and handler; `continueReading` carries the passage to open.
 */
export type LogEntryActionDescriptor =
  | { kind: Exclude<LogEntryActionKind, 'continueReading'> }
  | { kind: 'continueReading'; range: VerseRange };

/**
 * The passage "continue reading" opens after `endVerseId`: from the next verse
 * in the reader's canon to the end of that verse's chapter. `null` at the
 * canon's final verse.
 */
export function getContinueReadingRange(endVerseId: number, includeDeuterocanonical: boolean): VerseRange | null {
  const nextVerseId = Bible.getNextReadingVerseId(endVerseId, includeDeuterocanonical);
  if (!nextVerseId) { return null; }
  const { book, chapter } = Bible.parseVerseId(nextVerseId);
  return { startVerseId: nextVerseId, endVerseId: Bible.getLastBookChapterVerseId(book, chapter) };
}

/**
 * The action menu for a log entry, in display order. "Continue reading" is
 * offered only when `continueReading` is set and there is a next passage.
 */
export function buildLogEntryActions(
  entry: VerseRange,
  options: { continueReading: boolean; includeDeuterocanonical: boolean },
): LogEntryActionDescriptor[] {
  const continueRange = options.continueReading
    ? getContinueReadingRange(entry.endVerseId, options.includeDeuterocanonical)
    : null;
  return LOG_ENTRY_ACTION_KINDS.flatMap((kind): LogEntryActionDescriptor[] => {
    if (kind !== 'continueReading') { return [{ kind }]; }
    return continueRange ? [{ kind, range: continueRange }] : [];
  });
}
