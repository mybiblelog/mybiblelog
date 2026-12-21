import dayjs from 'dayjs';
import {
  describeReadingSuggestion,
  getTodayProgress,
  percentOfGoal,
  withNewVerseCounts,
} from '@mybiblelog/shared';
import { useDateVerseCountsStore } from '~/stores/date-verse-counts';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useReadingSuggestionsStore } from '~/stores/reading-suggestions';
import { useUserSettingsStore } from '~/stores/user-settings';
import { useTranslator } from '~/helpers/translator';

/**
 * Today's reading against the daily goal, plus how many verses each of
 * today's entries and each reading suggestion adds to the tracker's unique
 * verse count. Reading suggestions also get their display message here.
 */
export function useDailyReadingProgress() {
  const logEntriesStore = useLogEntriesStore();
  const dateVerseCountsStore = useDateVerseCountsStore();
  const readingSuggestionsStore = useReadingSuggestionsStore();
  const userSettingsStore = useUserSettingsStore();
  const translator = useTranslator();

  const today = () => dayjs().format('YYYY-MM-DD');
  const dailyGoal = computed(() => userSettingsStore.settings.dailyVerseCountGoal);

  const todayProgress = computed(() => getTodayProgress(logEntriesStore.currentLogEntries, today()));
  const logEntriesForToday = computed(() => todayProgress.value.logEntriesForToday);

  const readingSuggestionsWithNewVerseCounts = computed(() => {
    const date = today();
    const throughToday = logEntriesStore.currentLogEntries.filter(e => e.date <= date);
    const passages = readingSuggestionsStore.passages.map(({ startVerseId, endVerseId, context }) => ({
      startVerseId,
      endVerseId,
      suggestionContext: context
        ? describeReadingSuggestion(context, translator)
        : undefined,
    }));
    return withNewVerseCounts(throughToday, passages);
  });

  const versesReadToday = computed(() => todayProgress.value.versesReadToday);
  const newVersesReadToday = computed(() => dateVerseCountsStore.getDateVerseCounts(today()).unique);

  const dailyGoalPercentComplete = computed(() => percentOfGoal(versesReadToday.value, dailyGoal.value));
  const dailyGoalPercentCompleteNew = computed(() => percentOfGoal(newVersesReadToday.value, dailyGoal.value));

  return {
    logEntriesForToday,
    readingSuggestionsWithNewVerseCounts,
    newVersesReadToday,
    dailyGoalPercentComplete,
    dailyGoalPercentCompleteNew,
  };
}
