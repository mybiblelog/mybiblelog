<template>
  <div
    class="calendar-month-picker"
    role="dialog"
    :aria-label="t('choose_month')"
    data-testid="calendar-month-picker"
  >
    <div class="calendar-month-picker__nav">
      <button
        type="button"
        class="calendar-month-picker__step"
        :aria-label="mode === 'months' ? t('previous_year') : t('previous_years')"
        :disabled="!canStepBack"
        data-testid="calendar-month-picker-prev"
        @click="stepBack"
      >
        <caret-left-icon />
      </button>
      <button
        v-if="mode === 'months'"
        type="button"
        class="calendar-month-picker__heading calendar-month-picker__heading--toggle"
        :aria-label="t('choose_year')"
        data-testid="calendar-month-picker-year-toggle"
        @click="mode = 'years'"
      >
        {{ viewYear }}
        <caret-down-icon />
      </button>
      <span v-else class="calendar-month-picker__heading" data-testid="calendar-month-picker-year-range">
        {{ yearPage[0] }}–{{ yearPage[yearPage.length - 1] }}
      </span>
      <button
        type="button"
        class="calendar-month-picker__step"
        :aria-label="mode === 'months' ? t('next_year') : t('next_years')"
        :disabled="!canStepForward"
        data-testid="calendar-month-picker-next"
        @click="stepForward"
      >
        <caret-right-icon />
      </button>
    </div>

    <div v-if="mode === 'months'" ref="gridRef" class="calendar-month-picker__grid">
      <button
        v-for="m in months"
        :key="m.month"
        type="button"
        class="calendar-month-picker__cell"
        :class="{
          'calendar-month-picker__cell--selected': m.isSelected,
          'calendar-month-picker__cell--current': m.isCurrent,
        }"
        :disabled="!m.isSelectable"
        :aria-pressed="m.isSelected"
        :aria-label="m.longLabel"
        :data-month="m.key"
        data-testid="calendar-month-picker-month"
        @click="emit('select', viewYear, m.month)"
      >
        {{ m.label }}
      </button>
    </div>

    <div v-else ref="gridRef" class="calendar-month-picker__grid">
      <button
        v-for="pageYearOption in yearPage"
        :key="pageYearOption"
        type="button"
        class="calendar-month-picker__cell"
        :class="{
          'calendar-month-picker__cell--selected': pageYearOption === viewYear,
          'calendar-month-picker__cell--current': pageYearOption === bounds.maxYear,
        }"
        :disabled="!isPickerYearSelectable(bounds, pageYearOption)"
        :aria-pressed="pageYearOption === viewYear"
        :data-year="pageYearOption"
        data-testid="calendar-month-picker-year"
        @click="pickYear(pageYearOption)"
      >
        {{ pageYearOption }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  getYearPage,
  isPickerMonthSelectable,
  isPickerYearSelectable,
  type MonthPickerBounds,
} from '@mybiblelog/shared';
import CaretDownIcon from '~/components/svg/CaretDownIcon.vue';
import CaretLeftIcon from '~/components/svg/CaretLeftIcon.vue';
import CaretRightIcon from '~/components/svg/CaretRightIcon.vue';

const props = defineProps<{
  /** Year (e.g. 2026) of the month currently shown in the calendar. */
  year: number;
  /** Month (1-12) currently shown in the calendar. */
  month: number;
  bounds: MonthPickerBounds;
}>();
const emit = defineEmits<{ select: [year: number, month: number] }>();
const { t, locale } = useI18n();

const mode = ref<'months' | 'years'>('months');
// Clamp so a calendar paged outside the selectable range (prev/next are
// unbounded) still opens the picker on a year that has selectable months.
const viewYear = ref(Math.min(Math.max(props.year, props.bounds.minYear), props.bounds.maxYear));
// Any year on the year-grid page being viewed; paging moves it by a page.
const pageYear = ref(viewYear.value);
const gridRef = ref<HTMLElement | null>(null);

const yearPage = computed(() => getYearPage(pageYear.value, props.bounds.maxYear));

const months = computed(() => Array.from({ length: 12 }, (_, index) => {
  const month = index + 1;
  const date = new Date(viewYear.value, index, 1);
  return {
    month,
    key: `${viewYear.value}-${String(month).padStart(2, '0')}`,
    label: date.toLocaleString(locale.value, { month: 'short' }),
    longLabel: date.toLocaleString(locale.value, { month: 'long', year: 'numeric' }),
    isSelectable: isPickerMonthSelectable(props.bounds, viewYear.value, month),
    isSelected: viewYear.value === props.year && month === props.month,
    isCurrent: viewYear.value === props.bounds.maxYear && month === props.bounds.maxMonth,
  };
}));

const canStepBack = computed(() => mode.value === 'months'
  ? viewYear.value > props.bounds.minYear
  : yearPage.value[0]! > props.bounds.minYear);
const canStepForward = computed(() => mode.value === 'months'
  ? viewYear.value < props.bounds.maxYear
  : yearPage.value[yearPage.value.length - 1]! < props.bounds.maxYear);

function stepBack() {
  if (mode.value === 'months') { viewYear.value -= 1; }
  else { pageYear.value = yearPage.value[0]! - 1; }
}
function stepForward() {
  if (mode.value === 'months') { viewYear.value += 1; }
  else { pageYear.value = yearPage.value[yearPage.value.length - 1]! + 1; }
}
function pickYear(year: number) {
  viewYear.value = year;
  mode.value = 'months';
}

// Keep the year grid opening on the page that holds the year being viewed.
watch(mode, (next) => {
  if (next === 'years') { pageYear.value = viewYear.value; }
});

// Put keyboard focus on the selected (or first enabled) cell whenever a grid
// appears, so the picker is usable without a mouse straight away.
function focusGrid() {
  const grid = gridRef.value;
  if (!grid) { return; }
  const target = grid.querySelector<HTMLButtonElement>('[aria-pressed="true"]:not(:disabled)')
    ?? grid.querySelector<HTMLButtonElement>('button:not(:disabled)');
  target?.focus();
}
onMounted(focusGrid);
watch(mode, () => nextTick(focusGrid));
</script>

<style scoped>
.calendar-month-picker {
  position: absolute;
  top: calc(100% + var(--mbl-space-2xs));
  left: 0;
  z-index: 20;
  width: 18rem;
  max-width: calc(100vw - 2 * var(--mbl-space-md));
  padding: var(--mbl-space-sm);
  background: var(--mbl-bg-elevated);
  border: 1px solid var(--mbl-border);
  border-radius: var(--mbl-radius-xl);
  box-shadow: var(--mbl-shadow-popover);
  color: var(--mbl-text);
  text-align: left;
}

.calendar-month-picker__nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mbl-space-xs);
  margin-bottom: var(--mbl-space-xs);
}

.calendar-month-picker button {
  font: inherit;
  color: inherit;
  background: transparent;
  border: none;
  cursor: pointer;
}

.calendar-month-picker button:disabled {
  cursor: default;
  opacity: 0.35;
}

.calendar-month-picker button:focus-visible {
  outline: none;
  box-shadow: var(--mbl-focus-ring);
}

.calendar-month-picker__step {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: var(--mbl-radius-pill);
}

.calendar-month-picker__heading {
  display: inline-flex;
  align-items: center;
  gap: var(--mbl-space-3xs);
  padding: var(--mbl-space-2xs) var(--mbl-space-xs);
  font-weight: 600;
  border-radius: var(--mbl-radius-md);
}

.calendar-month-picker__step:not(:disabled):hover,
.calendar-month-picker__heading--toggle:hover,
.calendar-month-picker__cell:not(:disabled, .calendar-month-picker__cell--selected):hover {
  background: var(--mbl-overlay-05);
}

.calendar-month-picker__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--mbl-space-2xs);
}

.calendar-month-picker__cell {
  min-height: 2.5rem;
  padding: var(--mbl-space-xs) var(--mbl-space-2xs);
  border-radius: var(--mbl-radius-md);
  text-transform: capitalize;
}

.calendar-month-picker__cell--current {
  font-weight: 600;
  color: var(--mbl-link);
}

.calendar-month-picker .calendar-month-picker__cell--selected {
  background: var(--primary-color);
  color: var(--mbl-on-accent);
  font-weight: 600;
}
</style>

<i18n lang="json">
{
  "en": {
    "choose_month": "Choose month",
    "choose_year": "Choose year",
    "previous_year": "Previous year",
    "next_year": "Next year",
    "previous_years": "Earlier years",
    "next_years": "Later years"
  },
  "de": {
    "choose_month": "Monat auswählen",
    "choose_year": "Jahr auswählen",
    "previous_year": "Vorheriges Jahr",
    "next_year": "Nächstes Jahr",
    "previous_years": "Frühere Jahre",
    "next_years": "Spätere Jahre"
  },
  "es": {
    "choose_month": "Elegir mes",
    "choose_year": "Elegir año",
    "previous_year": "Año anterior",
    "next_year": "Año siguiente",
    "previous_years": "Años anteriores",
    "next_years": "Años posteriores"
  },
  "fr": {
    "choose_month": "Choisir le mois",
    "choose_year": "Choisir l'année",
    "previous_year": "Année précédente",
    "next_year": "Année suivante",
    "previous_years": "Années précédentes",
    "next_years": "Années suivantes"
  },
  "ko": {
    "choose_month": "월 선택",
    "choose_year": "연도 선택",
    "previous_year": "이전 연도",
    "next_year": "다음 연도",
    "previous_years": "이전 연도들",
    "next_years": "이후 연도들"
  },
  "pt": {
    "choose_month": "Escolher mês",
    "choose_year": "Escolher ano",
    "previous_year": "Ano anterior",
    "next_year": "Próximo ano",
    "previous_years": "Anos anteriores",
    "next_years": "Anos seguintes"
  },
  "uk": {
    "choose_month": "Вибрати місяць",
    "choose_year": "Вибрати рік",
    "previous_year": "Попередній рік",
    "next_year": "Наступний рік",
    "previous_years": "Попередні роки",
    "next_years": "Наступні роки"
  }
}
</i18n>
