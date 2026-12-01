<template>
  <div>
    <h2 class="mbl-title mbl-title--5">
      {{ t('start_page.daily_verse_count_goal.title') }}
    </h2>
    <div class="mbl-content">
      <p>
        {{ t('start_page.daily_verse_count_goal.description') }}
      </p>

      <h3 class="mbl-title mbl-title--6">
        {{ t('start_page.daily_verse_count_goal.i_want_to') }}
      </h3>
    </div>

    <div class="option-cards">
      <!-- Read in 1 year -->
      <div class="option-card" :class="{ 'is-selected': selectedOption === 'year' }" @click="selectedOption = 'year'">
        <div class="option-card-radio">
          <input v-model="selectedOption" type="radio" value="year" @click.stop>
        </div>
        <div class="option-mbl-card__content">
          <div class="option-card-title">
            {{ t('start_page.daily_verse_count_goal.read_in_year') }}
          </div>
          <div class="option-card-details">
            <div class="detail-row">
              <span class="detail-label">{{ t('start_page.daily_verse_count_goal.daily_verse_count') }}:</span>
              <span class="detail-value">{{ getDailyGoalForOption('year').toLocaleString() }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">{{ t('start_page.daily_verse_count_goal.finish_on') }}:</span>
              <span class="detail-value">{{ getFinishDateForOption('year') }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Read by specific date -->
      <div class="option-card" :class="{ 'is-selected': selectedOption === 'specific' }" @click="selectedOption = 'specific'">
        <div class="option-card-radio">
          <input v-model="selectedOption" type="radio" value="specific" @click.stop>
        </div>
        <div class="option-mbl-card__content">
          <div class="option-card-title">
            {{ t('start_page.daily_verse_count_goal.read_by_specific_date') }}
          </div>
          <div class="option-card-details">
            <div class="detail-row">
              <label class="detail-label">{{ t('start_page.daily_verse_count_goal.goal_finish_date') }}:</label>
              <input
                v-model="goalFinishDate"
                class="mbl-input detail-input"
                type="date"
                :min="minDate"
                :disabled="selectedOption !== 'specific'"
                @click.stop
              >
            </div>
            <div v-if="calculatedDailyGoal" class="detail-row">
              <span class="detail-label">{{ t('start_page.daily_verse_count_goal.daily_verse_count') }}:</span>
              <span class="detail-value">{{ calculatedDailyGoal.toLocaleString() }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Read at my own pace -->
      <div class="option-card" :class="{ 'is-selected': selectedOption === 'ownpace' }" @click="selectedOption = 'ownpace'">
        <div class="option-card-radio">
          <input v-model="selectedOption" type="radio" value="ownpace" @click.stop>
        </div>
        <div class="option-mbl-card__content">
          <div class="option-card-title">
            {{ t('start_page.daily_verse_count_goal.read_at_own_pace') }}
          </div>
          <div class="option-card-details">
            <div class="detail-row">
              <label class="detail-label">{{ t('start_page.daily_verse_count_goal.daily_verse_count') }}:</label>
              <input
                v-model.number="dailyVerseCountGoal"
                class="mbl-input detail-input"
                type="number"
                min="1"
                max="1111"
                :disabled="selectedOption !== 'ownpace'"
                @click.stop
              >
            </div>
            <div v-if="calculatedFinishDate" class="detail-row">
              <span class="detail-label">{{ t('start_page.daily_verse_count_goal.finish_on') }}:</span>
              <span class="detail-value">{{ calculatedFinishDate }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="error" class="mbl-help mbl-help--danger">
      {{ error }}
    </div>

    <div class="mbl-content">
      <p class="mbl-help">
        {{ t('start_page.daily_verse_count_goal.change_hint') }}
      </p>
    </div>

    <div class="mbl-field">
      <div class="mbl-control mbl-button-group">
        <button class="mbl-button" :disabled="isSaving" @click="handlePrevious">
          {{ previousButtonText }}
        </button>
        <button class="mbl-button mbl-button--primary" data-testid="start-goal-next" :disabled="isSaving" @click="handleSubmit">
          {{ nextButtonText }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import { Bible } from '@mybiblelog/shared';
import { useUserSettingsStore } from '~/stores/user-settings';

// Total verses depend on the reader's canon, which is chosen earlier in the
// onboarding flow, so the "read in a year" style goals reflect that choice.
const totalBibleVerses = computed(() =>
  Bible.getTotalVerseCount(useUserSettingsStore().settings.includeDeuterocanonical),
);

type GoalOption = 'year' | '2years' | '6months' | 'specific' | 'ownpace';

const props = withDefaults(defineProps<{
  initialValue?: number;
  nextButtonText?: string;
  previousButtonText?: string;
  showToast?: boolean;
}>(), {
  initialValue: 0,
  nextButtonText: 'Save and Continue',
  previousButtonText: 'Back',
  showToast: true,
});

const emit = defineEmits<{
  next: [];
  previous: [];
  saved: [value: number];
}>();

const { t, locale } = useComponentI18n('components/forms/settings/DailyVerseCountGoalForm');

const dailyVerseCountGoal = ref<number>(props.initialValue || 0);
const goalFinishDate = ref('');
const selectedOption = ref<GoalOption>('year');

const { isSaving, error, submit: handleSubmit } = useSettingsWizardStep({
  validate: () => Boolean(
    dailyVerseCountGoal.value && dailyVerseCountGoal.value >= 1 && dailyVerseCountGoal.value <= 1111,
  ),
  save: () => useUserSettingsStore().updateSettings({ dailyVerseCountGoal: dailyVerseCountGoal.value }),
  successMessage: () => t('messaging.daily_verse_count_goal_saved_successfully'),
  errorMessage: () => t('messaging.unable_to_save_daily_verse_count_goal'),
  showToast: () => props.showToast,
  onSuccess: () => {
    emit('saved', dailyVerseCountGoal.value);
    emit('next');
  },
});

const minDate = computed(() => dayjs().add(1, 'day').format('YYYY-MM-DD'));

const daysToFinish = computed(() => {
  if (!goalFinishDate.value) { return null; }
  const today = dayjs().startOf('day');
  const goalDate = dayjs(goalFinishDate.value).startOf('day');
  const difference = goalDate.diff(today, 'day');
  return difference > 0 ? difference : null;
});

const calculatedDailyGoal = computed(() => {
  if (selectedOption.value !== 'specific' || !daysToFinish.value || daysToFinish.value <= 0) {
    return null;
  }
  return Math.ceil(totalBibleVerses.value / daysToFinish.value);
});

const calculatedFinishDate = computed(() => {
  if (selectedOption.value !== 'ownpace' || !dailyVerseCountGoal.value || dailyVerseCountGoal.value <= 0) {
    return null;
  }
  const daysNeeded = Math.ceil(totalBibleVerses.value / dailyVerseCountGoal.value);
  return displayDate(dayjs().add(daysNeeded, 'day').format('YYYY-MM-DD'));
});

function getDailyGoalForOption(option: GoalOption) {
  const today = dayjs().startOf('day');
  let days;
  switch (option) {
  case '2years': days = today.add(2, 'year').diff(today, 'day'); break;
  case 'year': days = today.add(1, 'year').diff(today, 'day'); break;
  case '6months': days = today.add(6, 'month').diff(today, 'day'); break;
  default: return 0;
  }
  return Math.ceil(totalBibleVerses.value / days);
}

function getFinishDateForOption(option: GoalOption) {
  const today = dayjs().startOf('day');
  let targetDate;
  switch (option) {
  case '2years': targetDate = today.add(2, 'year'); break;
  case 'year': targetDate = today.add(1, 'year'); break;
  case '6months': targetDate = today.add(6, 'month'); break;
  default: return '';
  }
  return displayDate(targetDate.format('YYYY-MM-DD'));
}

function displayDate(dateString: string) {
  const date = dayjs(dateString).toDate();
  const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'long', day: 'numeric' };
  return date.toLocaleDateString(locale.value, options);
}

function updateDateFromOption(option: GoalOption) {
  const today = dayjs().startOf('day');
  let targetDate;
  switch (option) {
  case '2years': targetDate = today.add(2, 'year'); break;
  case 'year': targetDate = today.add(1, 'year'); break;
  case '6months': targetDate = today.add(6, 'month'); break;
  default: return;
  }
  goalFinishDate.value = targetDate.format('YYYY-MM-DD');
}

watch(selectedOption, (newOption) => {
  if (newOption === 'specific') {
    if (!goalFinishDate.value) { updateDateFromOption('year'); }
  }
  else if (newOption === 'ownpace') {
    if (!dailyVerseCountGoal.value || dailyVerseCountGoal.value < 1) {
      dailyVerseCountGoal.value = getDailyGoalForOption('year');
    }
  }
  else {
    updateDateFromOption(newOption);
    dailyVerseCountGoal.value = getDailyGoalForOption(newOption);
  }
});

watch(goalFinishDate, (newDate) => {
  if (newDate && selectedOption.value === 'specific' && calculatedDailyGoal.value) {
    dailyVerseCountGoal.value = calculatedDailyGoal.value;
  }
});

watch(calculatedDailyGoal, (newGoal) => {
  if (newGoal && selectedOption.value === 'specific') {
    dailyVerseCountGoal.value = newGoal;
  }
});

watch(() => props.initialValue, (newValue) => {
  if (newValue) {
    dailyVerseCountGoal.value = newValue;
    if (!selectedOption.value || selectedOption.value === 'year') {
      const yearGoal = getDailyGoalForOption('year');
      const twoYearGoal = getDailyGoalForOption('2years');
      const sixMonthGoal = getDailyGoalForOption('6months');
      if (Math.abs(newValue - yearGoal) < Math.abs(newValue - twoYearGoal) &&
        Math.abs(newValue - yearGoal) < Math.abs(newValue - sixMonthGoal)) {
        selectedOption.value = 'year';
      }
      else if (Math.abs(newValue - twoYearGoal) < Math.abs(newValue - sixMonthGoal)) {
        selectedOption.value = '2years';
      }
      else if (Math.abs(newValue - sixMonthGoal) < 5) {
        selectedOption.value = '6months';
      }
      else {
        selectedOption.value = 'ownpace';
      }
    }
  }
});

onMounted(() => {
  updateDateFromOption('year');
  dailyVerseCountGoal.value = getDailyGoalForOption('year');
});

function handlePrevious() {
  emit('previous');
}
</script>

<style scoped>
.option-cards {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-md);
  margin-bottom: var(--mbl-space-xl);
}

.option-card {
  display: flex;
  align-items: flex-start;
  border: 2px solid var(--mbl-border);
  border-radius: var(--mbl-radius-sm);
  padding: var(--mbl-space-md);
  cursor: pointer;
  transition: border-color 0.2s, background-color 0.2s;
}

.option-card:hover {
  border-color: var(--mbl-secondary);
  background-color: var(--mbl-bg-muted);
}

.option-card.is-selected {
  border-color: var(--mbl-secondary);
  background-color: var(--mbl-message-info-bg);
}

.option-card-radio {
  margin-right: var(--mbl-space-md);
  margin-top: var(--mbl-space-2xs);
  flex-shrink: 0;
}

.option-card-radio input[type="radio"] {
  cursor: pointer;
}

.option-mbl-card__content {
  flex: 1;
  min-width: 0;
}

.option-card-title {
  font-weight: 600;
  margin-bottom: var(--mbl-space-sm);
  font-size: 1rem;
}

.option-card-details {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-xs);
}

.detail-row {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-xs);
  flex-wrap: wrap;
}

.detail-label {
  font-weight: 500;
  min-width: fit-content;
}

.detail-value {
  color: var(--secondary-color);
  font-weight: 600;
}

.detail-input {
  max-width: 200px;
  flex: 0 0 auto;
}

.detail-input:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
