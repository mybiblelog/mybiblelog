import dayjs from 'dayjs';
import { buildTodayCards, type TodayCards } from '@mybiblelog/shared';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useReadingGoalsStore } from '~/stores/reading-goals';
import { useReadingPlansStore } from '~/stores/reading-plans';
import { useUserSettingsStore } from '~/stores/user-settings';

/**
 * The Today page's reading cards: goals, plan enrollments and the Bible
 * tracker, each turned into the same card shape by `buildTodayCards`. Derived
 * on demand from the stores, so logging or editing reading updates it without
 * a refresh step.
 */
export function useTodayReadings() {
  const logEntriesStore = useLogEntriesStore();
  const readingGoalsStore = useReadingGoalsStore();
  const readingPlansStore = useReadingPlansStore();
  const userSettingsStore = useUserSettingsStore();

  const todayCards = computed<TodayCards>(() => buildTodayCards({
    goals: readingGoalsStore.goals,
    enrollments: readingPlansStore.enrollments,
    logEntries: logEntriesStore.logEntries,
    currentLogEntries: logEntriesStore.currentLogEntries,
    today: dayjs().format('YYYY-MM-DD'),
    includeDeuterocanonical: userSettingsStore.settings.includeDeuterocanonical,
  }));

  /** Shown when goals and plans together ask well beyond the daily verse goal. */
  const exceedsDailyGoal = computed(() => {
    const goal = userSettingsStore.settings.dailyVerseCountGoal;
    return goal > 0 && todayCards.value.targetVerses > goal * 1.25;
  });

  return {
    cards: computed(() => todayCards.value.cards),
    targetVerses: computed(() => todayCards.value.targetVerses),
    exceedsDailyGoal,
  };
}
