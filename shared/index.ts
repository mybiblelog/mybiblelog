// Main exports
export { default as Bible } from './bible/index.js';
export { default as BrowserCache } from './platform/browser-cache.js';

// Utility exports
export * from './text/linkify.js';
export * from './bible/apps.js';
export * from './bible/translations.js';
export * from './platform/device.js';
export * from './platform/date-helpers.js';
export { computeDateVerseCounts, recomputeDateVerseCounts, type DateVerseCounts, type DateVerseCountsMap, type DateVerseCountLogEntry } from './insights/date-verse-counts.js';
export {
  filterEntriesByDateRange,
  getIntensityLevel,
  buildContributionCalendar,
  computeBookLastRead,
  getRecencyLevel,
  computeBookRecency,
  computeBookFrequencies,
  computeDailyVerseSeries,
  type InsightsLogEntry,
  type HeatmapCell,
  type HeatmapWeek,
  type ContributionCalendar,
  type BookLastRead,
  type BookRecency,
  type BookFrequency,
  type DailyVersePoint,
} from './insights/insights.js';

// Framework-agnostic UI/domain logic (consumable from a React hook, a Pinia
// store, or a plain component).
export {
  getAllBookOptions,
  getBookOptions,
  filterAndSortBookOptions,
  type BookOption,
  type Testament,
  type TestamentFilter,
  type BookSortOrder,
  type FilterAndSortBookOptions,
} from './bible/options.js';
export {
  parseVerseInput,
  coerceVerseRange,
  formatVerseRange,
  type ParseVerseInputOptions,
  type ParsedVerseInput,
} from './log-entry/verse-input.js';
export {
  buildMonthGrid,
  type MonthGridDay,
  type BuildMonthGridInput,
} from './insights/calendar.js';
export {
  buildLineChartGeometry,
  buildMultiLineChartGeometry,
  DEFAULT_CHART_DIMENSIONS,
  type ChartSeriesPoint,
  type ChartDimensions,
  type ChartPoint,
  type ChartYTick,
  type LineChartGeometry,
  type NamedChartSeries,
  type MultiLineSeriesGeometry,
  type MultiLineChartGeometry,
} from './insights/charts.js';
export {
  getBookIndexFromVerseId,
  isBookComplete,
  isBibleComplete,
  evaluateAchievement,
  type CompletionLogEntry,
  type AchievementEvent,
} from './log-entry/rules.js';
export {
  computeBibleProgress,
  type BibleProgress,
  type BookProgress,
  type ChapterProgress,
} from './bible/progress.js';
export {
  withSegmentPercentages,
  type SegmentWithPercentage,
} from './bible/segment-view.js';
export {
  TagSortOrders,
  compareByLabelAsc,
  getObjectIdCreatedMsOrNull,
  getTagCreatedMsOrNull,
  normalizeHexColor,
  hexToRgb,
  rgbToHue,
  makeTagComparator,
  normalizeSortOrder,
  sortPassageNoteTags,
  type SortablePassageNoteTag,
  type PassageNoteTagSortOrder,
} from './passage-note-tags/sort.js';
export {
  getRecentDates,
  getLastLogEntryPerBook,
  filterSuggestionsOverlappingPassages,
  filterRangesByPassage,
  cropRangesByPassage,
  passageIsRead,
  getBookChapterRanges,
  getBookSuggestions,
  getReadingPathSuggestions,
  getReadingSuggestions,
  readingPathNT,
  readingPathOT,
  readingPathWisdom,
  type ReadingSuggestionPassage,
  type ReadingSuggestionLogEntry,
  type ReadingSuggestionContext,
  type ReadingSuggestion,
} from './insights/reading-suggestions.js';
export {
  fetchLogEntries,
  postLogEntry,
  patchLogEntry,
  deleteLogEntryRequest,
  type LogEntry,
  type CreateLogEntryInput,
  type UpdateLogEntryInput,
} from './log-entry/api.js';
export {
  TAG_LABEL_MAX_LENGTH,
  TAG_DESCRIPTION_MAX_LENGTH,
  parsePassageNoteTag,
  fetchPassageNoteTags,
  createPassageNoteTag,
  updatePassageNoteTag,
  deletePassageNoteTag,
  type PassageNoteTag,
  type PassageNoteTagInput,
  type UpdatePassageNoteTagInput,
} from './passage-note-tags/api.js';
export {
  defaultPassageNotesSort,
  buildPassageNotesQueryString,
  parsePassageNote,
  parsePassageNotes,
  fetchPassageNotesPage,
  fetchBookNoteCounts,
  createPassageNote,
  updatePassageNote,
  deletePassageNote,
  type NotePassage,
  type PassageNote,
  type PassageNoteInput,
  type UpdatePassageNoteInput,
  type PassageNotesQuery,
  type PassageNotesPageMeta,
  type PassageNotesSortOn,
  type PassageNotesSortDirection,
  type PassageNotesTagMatching,
  type PassageNotesPassageMatching,
} from './passage-notes/api.js';
export {
  parseServerUserSettings,
  fetchUserSettings,
  patchUserSettings,
  deleteUserAccount,
  type ServerUserSettings,
} from './user-settings/api.js';
export {
  FEEDBACK_MESSAGE_MAX_LENGTH,
  postFeedback,
  type FeedbackKind,
  type FeedbackInput,
} from './feedback/api.js';
export {
  login,
  loginWithGoogleIdToken,
  fetchAuthUser,
  logout,
  register,
  verifyEmail,
  resendVerificationEmail,
  beginPasswordReset,
  validatePasswordResetCode,
  completePasswordReset,
  beginEmailChange,
  completeEmailChange,
  type AuthUser,
  type AuthSession,
  type ResendVerificationResult,
} from './auth/api.js';
export { runWithConcurrencyLimit } from './platform/concurrency.js';
export {
  THEME_MODES,
  isThemeMode,
  normalizeThemeMode,
  resolveTheme,
  type ThemeMode,
  type ResolvedTheme,
} from './platform/theme.js';
export { parseCookieHeader } from './platform/cookies.js';
export {
  DEFAULT_BOOK_LIST_PREFS,
  normalizeBookListPrefs,
  type BookListPrefs,
} from './bible/book-list-prefs.js';
export { validateFeedbackForm } from './feedback/validation.js';
export {
  default as bibleBookGuides,
  getBookGuide,
  formatKeyPassage,
  type BibleBookGuide,
  type BibleBookSection,
} from './bible/book-guides.js';
export { MAX_PAGE_SIZE, clamp, parseIntOr, pickEnum } from './query/codec.js';
export { buildResultsSummary, type ResultsSummary } from './query/results-summary.js';
export {
  decodeLogEntriesRouteQuery,
  encodeLogEntriesQueryToRoute,
  defaultLogEntriesQuery,
  type LogEntriesQuery,
  type LogEntriesSortDirection,
} from './log-entry/route-query.js';
export {
  decodePassageNotesRouteQuery,
  encodePassageNotesQueryToRoute,
  defaultPassageNotesQuery,
} from './passage-notes/route-query.js';
export {
  WORDS_PER_MINUTE,
  getBookWordCount,
  getBookReadingMinutes,
  getTotalWordCount,
  formatReadingTime,
  getDaysAtChaptersPerDay,
  getDaysAtMinutesPerDay,
  type ReadingTimeUnits,
} from './bible/reading-time.js';
export {
  filterAndSortLogEntries,
  logEntryPageStarts,
  groupLogEntriesByDate,
  offsetForLogEntryPage,
  paginateLogEntriesByDay,
  type PageableLogEntry,
  type LogEntryDayGroup,
  type LogEntriesPage,
} from './log-entry/paging.js';
export {
  totalPagesFor,
  clampPage,
  paginationFromMeta,
  type OffsetPagination,
} from './query/pagination.js';
export {
  initDraftQuery,
  isDraftDirty,
  setDraftFields,
  applyDraftQuery,
  syncDraftFromApplied,
  type DraftQueryState,
  type DraftQueryNormalizer,
} from './query/draft-query.js';
export {
  passageRangeFromFilter,
  filterFieldsFromPassageRange,
  type PassageRangeFilterFields,
  type PassageFilterRange,
} from './query/passage-range-filter.js';
export {
  selectTagsByIds,
  resolvePassageNoteTags,
  type ResolvableTag,
  type ResolvedPassageNoteTag,
  type ResolvePassageNoteTagsOptions,
} from './passage-note-tags/resolve.js';
export {
  addPassageNoteTag,
  upsertPassageNoteTag,
  removePassageNoteTag,
} from './passage-note-tags/state.js';
export {
  selectCurrentLogEntries,
  hasLogEntriesOn,
  upsertById,
} from './log-entry/selectors.js';
export {
  createDefaultUserSettings,
  applySettingsUpdate,
  normalizeServerSettings,
  type UserSettings,
  type UserSettingsUpdate,
  type PreferredBibleApp,
  type PreferredBibleVersion,
} from './user-settings/settings.js';
export { applyPassageNotesQueryUpdate } from './passage-notes/query-state.js';
export {
  withNewVerseCount,
  withNewVerseCounts,
  percentOfGoal,
  getTodayProgress,
} from './insights/daily-progress.js';
export {
  LOG_ENTRY_ACTION_KINDS,
  getContinueReadingRange,
  buildLogEntryActions,
  type LogEntryActionKind,
  type LogEntryActionDescriptor,
} from './log-entry/actions.js';
export {
  closedEditorSession,
  openEditorSession,
  updateEditorSession,
  isEditorSessionDirty,
  beginEditorSave,
  endEditorSave,
  editorSaveFailed,
  toEditorErrors,
  type EditorSession,
  type EditorErrors,
} from './platform/editor-session.js';
export {
  runLogEntryMutationEffects,
  type LogEntryMutation,
  type LogEntryMutationEffects,
} from './log-entry/mutation-effects.js';
export type { HttpClient, ApiResponse } from './platform/http-client.js';
export {
  ApiError,
  UnknownApiError,
  toApiErrorCode,
  parseApiErrorBody,
  mapFormErrors,
  type ApiErrorDetail,
  type ApiErrorPayload,
  type ParsedApiErrorPayload,
} from './platform/api-error.js';
export type { Translator } from './platform/translator.js';

// The passage and editor state machines share transition names (selectBook,
// etc.), so they are exposed as namespaces rather than flattened.
// Playwright's Babel loader can't parse `export * as X from`, so namespaces are
// imported then re-exported.
import * as PassageSelection from './log-entry/passage-selection.js';
import * as LogEntryEditorMachine from './log-entry/editor-machine.js';
export { PassageSelection, LogEntryEditorMachine };
export type { LogEntryEditorModel } from './log-entry/editor-machine.js';
export type {
  PassageSelectionState,
  PassageSelectionOptions,
  PassageSelectionResult,
  SingleVerseSelection,
  SingleSelectionStep,
  SingleSelectionResult,
} from './log-entry/passage-selection.js';

// i18n exports
export * from './platform/i18n.js';
export { ApiErrorCode, ApiErrorDetailCode, ALL_API_ERROR_CODES } from './platform/api-error-codes.js';
export { loadLocaleMessages, namespaces, type Namespace, type Resources } from './i18n/index.js';
export { apiErrorKey, translateApiError, describeReadingSuggestion } from './i18n/describe.js';

// Scripture passage types (provider-neutral)
export type {
  PassageBlock,
  PassageCursor,
  PassageTranslation,
  PassageVerseSegment,
  ScripturePassageChunk,
} from './bible/scripture.js';

// Static data exports
export { default as bibleBooks } from './bible/static/bible-books.js';
export { default as chapterVerses } from './bible/static/chapter-verses/nasb.js';
export { default as bibleBookWordCounts } from './bible/static/book-word-counts.js';

// Type exports
export type { BibleBook } from './bible/static/bible-books.js';
export type { ParsedVerseId, Segment, VerseId, VerseRange } from './bible/index.js';
