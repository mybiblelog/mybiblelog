// Main exports
export { default as Bible } from './bible/index.ts';
export { default as BrowserCache } from './platform/browser-cache.ts';

// Utility exports
export * from './text/linkify.ts';
export * from './bible/apps.ts';
export * from './bible/translations.ts';
export * from './platform/device.ts';
export * from './platform/date-helpers.ts';
export { isISODate } from './platform/iso-date.ts';
export { computeDateVerseCounts, recomputeDateVerseCounts, type DateVerseCounts, type DateVerseCountsMap, type DateVerseCountLogEntry } from './insights/date-verse-counts.ts';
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
} from './insights/insights.ts';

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
} from './bible/options.ts';
export {
  parseVerseInput,
  coerceVerseRange,
  formatVerseRange,
  type ParseVerseInputOptions,
  type ParsedVerseInput,
} from './log-entry/verse-input.ts';
export {
  buildMonthGrid,
  getMonthPickerBounds,
  isPickerYearSelectable,
  isPickerMonthSelectable,
  getYearPage,
  YEAR_PAGE_SIZE,
  type MonthGridDay,
  type BuildMonthGridInput,
  type MonthPickerBounds,
  type GetMonthPickerBoundsInput,
} from './insights/calendar.ts';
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
} from './insights/charts.ts';
export {
  getBookIndexFromVerseId,
  isBookComplete,
  isBibleComplete,
  evaluateAchievement,
  type CompletionLogEntry,
  type AchievementEvent,
} from './log-entry/rules.ts';
export {
  computeBibleProgress,
  type BibleProgress,
  type BookProgress,
  type ChapterProgress,
} from './bible/progress.ts';
export {
  withSegmentPercentages,
  type SegmentWithPercentage,
} from './bible/segment-view.ts';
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
} from './passage-note-tags/sort.ts';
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
} from './insights/reading-suggestions.ts';
export {
  fetchLogEntries,
  postLogEntry,
  patchLogEntry,
  deleteLogEntryRequest,
  type LogEntry,
  type CreateLogEntryInput,
  type UpdateLogEntryInput,
} from './log-entry/api.ts';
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
} from './passage-note-tags/api.ts';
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
} from './passage-notes/api.ts';
export {
  parseServerUserSettings,
  fetchUserSettings,
  patchUserSettings,
  deleteUserAccount,
  type ServerUserSettings,
} from './user-settings/api.ts';
export {
  FEEDBACK_MESSAGE_MAX_LENGTH,
  postFeedback,
  type FeedbackKind,
  type FeedbackInput,
} from './feedback/api.ts';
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
} from './auth/api.ts';
export { runWithConcurrencyLimit } from './platform/concurrency.ts';
export {
  THEME_MODES,
  isThemeMode,
  normalizeThemeMode,
  resolveTheme,
  type ThemeMode,
  type ResolvedTheme,
} from './platform/theme.ts';
export { parseCookieHeader } from './platform/cookies.ts';
export {
  DEFAULT_BOOK_LIST_PREFS,
  normalizeBookListPrefs,
  type BookListPrefs,
} from './bible/book-list-prefs.ts';
export { validateFeedbackForm } from './feedback/validation.ts';
export {
  default as bibleBookGuides,
  getBookGuide,
  formatKeyPassage,
  type BibleBookGuide,
  type BibleBookSection,
} from './bible/book-guides.ts';
export { MAX_PAGE_SIZE, clamp, parseIntOr, pickEnum } from './query/codec.ts';
export { buildResultsSummary, type ResultsSummary } from './query/results-summary.ts';
export {
  decodeLogEntriesRouteQuery,
  encodeLogEntriesQueryToRoute,
  defaultLogEntriesQuery,
  type LogEntriesQuery,
  type LogEntriesSortDirection,
  normalizeDateString,
} from './log-entry/route-query.ts';
export {
  decodePassageNotesRouteQuery,
  encodePassageNotesQueryToRoute,
  defaultPassageNotesQuery,
} from './passage-notes/route-query.ts';
export {
  WORDS_PER_MINUTE,
  getBookWordCount,
  getBookReadingMinutes,
  getTotalWordCount,
  formatReadingTime,
  getDaysAtChaptersPerDay,
  getDaysAtMinutesPerDay,
  type ReadingTimeUnits,
} from './bible/reading-time.ts';
export {
  filterAndSortLogEntries,
  logEntryPageStarts,
  groupLogEntriesByDate,
  offsetForLogEntryPage,
  paginateLogEntriesByDay,
  type PageableLogEntry,
  type LogEntryDayGroup,
  type LogEntriesPage,
} from './log-entry/paging.ts';
export {
  totalPagesFor,
  clampPage,
  paginationFromMeta,
  type OffsetPagination,
} from './query/pagination.ts';
export {
  initDraftQuery,
  isDraftDirty,
  setDraftFields,
  applyDraftQuery,
  syncDraftFromApplied,
  type DraftQueryState,
  type DraftQueryNormalizer,
} from './query/draft-query.ts';
export {
  passageRangeFromFilter,
  filterFieldsFromPassageRange,
  type PassageRangeFilterFields,
  type PassageFilterRange,
} from './query/passage-range-filter.ts';
export {
  selectTagsByIds,
  resolvePassageNoteTags,
  type ResolvableTag,
  type ResolvedPassageNoteTag,
  type ResolvePassageNoteTagsOptions,
} from './passage-note-tags/resolve.ts';
export {
  addPassageNoteTag,
  upsertPassageNoteTag,
  removePassageNoteTag,
} from './passage-note-tags/state.ts';
export {
  selectCurrentLogEntries,
  hasLogEntriesOn,
  upsertById,
} from './log-entry/selectors.ts';
export {
  createDefaultUserSettings,
  applySettingsUpdate,
  normalizeServerSettings,
  type UserSettings,
  type UserSettingsUpdate,
  type PreferredBibleApp,
  type PreferredBibleVersion,
} from './user-settings/settings.ts';
export { applyPassageNotesQueryUpdate } from './passage-notes/query-state.ts';
export {
  withNewVerseCount,
  withNewVerseCounts,
  percentOfGoal,
  getTodayProgress,
} from './insights/daily-progress.ts';
export {
  LOG_ENTRY_ACTION_KINDS,
  getContinueReadingRange,
  buildLogEntryActions,
  type LogEntryActionKind,
  type LogEntryActionDescriptor,
} from './log-entry/actions.ts';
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
} from './platform/editor-session.ts';
export {
  runLogEntryMutationEffects,
  type LogEntryMutation,
  type LogEntryMutationEffects,
} from './log-entry/mutation-effects.ts';
export type { HttpClient, ApiResponse } from './platform/http-client.ts';
export {
  ApiError,
  UnknownApiError,
  toApiErrorCode,
  parseApiErrorBody,
  mapFormErrors,
  type ApiErrorDetail,
  type ApiErrorPayload,
  type ParsedApiErrorPayload,
} from './platform/api-error.ts';
export type { Translator } from './platform/translator.ts';

// The passage and editor state machines share transition names (selectBook,
// etc.), so they are exposed as namespaces rather than flattened.
// Playwright's Babel loader can't parse `export * as X from`, so namespaces are
// imported then re-exported.
import * as PassageSelection from './log-entry/passage-selection.ts';
import * as LogEntryEditorMachine from './log-entry/editor-machine.ts';
export { PassageSelection, LogEntryEditorMachine };
export type { LogEntryEditorModel } from './log-entry/editor-machine.ts';
export type {
  PassageSelectionState,
  PassageSelectionOptions,
  PassageSelectionResult,
  SingleVerseSelection,
  SingleSelectionStep,
  SingleSelectionResult,
} from './log-entry/passage-selection.ts';

// i18n exports
export * from './platform/i18n.ts';
export { ApiErrorCode, ApiErrorDetailCode, ALL_API_ERROR_CODES } from './platform/api-error-codes.ts';
export { loadLocaleMessages, namespaces, type Namespace, type Resources } from './i18n/index.ts';
export { apiErrorKey, translateApiError, describeReadingSuggestion } from './i18n/describe.ts';

// Scripture passage types (provider-neutral)
export type {
  PassageBlock,
  PassageCursor,
  PassageTranslation,
  PassageVerseSegment,
  ScripturePassageChunk,
} from './bible/scripture.ts';

// Static data exports
export { default as bibleBooks } from './bible/static/bible-books.ts';
export { default as chapterVerses } from './bible/static/chapter-verses/nasb.ts';
export { default as bibleBookWordCounts } from './bible/static/book-word-counts.ts';

// Type exports
export type { BibleBook } from './bible/static/bible-books.ts';
export type { ParsedVerseId, Segment, VerseId, VerseRange } from './bible/index.ts';
