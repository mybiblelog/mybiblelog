<template>
  <button
    type="button"
    class="calendar-date-indicator"
    :aria-label="t('choose_month_of', { month: longLabel })"
    aria-haspopup="dialog"
    :aria-expanded="expanded"
    data-testid="calendar-month-picker-toggle"
    @click="emit('open')"
  >
    <!-- Year stacked over the month name, matching the mobile calendar header:
         long localized month names stay readable instead of crowding the nav. -->
    <span class="calendar-date-indicator__year" data-testid="calendar-selected-year">{{ year }}</span>
    <span class="calendar-date-indicator__month" data-testid="calendar-selected-month">
      {{ monthName }}
      <caret-down-icon width="1.25rem" height="1.25rem" class="calendar-date-indicator__caret" :class="{ 'calendar-date-indicator__caret--open': expanded }" />
    </span>
  </button>
</template>

<script setup lang="ts">
import type { Dayjs } from 'dayjs';
import CaretDownIcon from '~/components/svg/CaretDownIcon.vue';

const props = withDefaults(defineProps<{ selectedDate: Dayjs; expanded?: boolean }>(), { expanded: false });
const emit = defineEmits<{ open: [] }>();
const { t, locale } = useI18n();

const year = computed(() => props.selectedDate.year());
const monthName = computed(() => props.selectedDate.toDate().toLocaleString(locale.value, { month: 'long' }));
const longLabel = computed(() => props.selectedDate.toDate().toLocaleString(locale.value, { month: 'long', year: 'numeric' }));
</script>

<style scoped>
.calendar-date-indicator {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  padding: var(--mbl-space-2xs) var(--mbl-space-xs);
  margin: calc(-1 * var(--mbl-space-2xs)) calc(-1 * var(--mbl-space-xs));
  font: inherit;
  color: var(--mbl-text);
  text-align: left;
  background: transparent;
  border: none;
  border-radius: var(--mbl-radius-md);
  cursor: pointer;
}

.calendar-date-indicator:hover { background: var(--mbl-overlay-05); }

.calendar-date-indicator:focus-visible {
  outline: none;
  box-shadow: var(--mbl-focus-ring);
}

.calendar-date-indicator__year {
  color: var(--mbl-text-muted);
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.2;
}

.calendar-date-indicator__month {
  display: inline-flex;
  align-items: center;
  gap: var(--mbl-space-3xs);
  font-size: var(--mbl-title-4);
  font-weight: 600;
  line-height: 1.15;
  text-transform: capitalize;
}

.calendar-date-indicator__caret {
  flex-shrink: 0;
  color: var(--mbl-text-muted);
  transition: transform 0.15s;
}

.calendar-date-indicator__caret--open { transform: rotate(180deg); }
</style>

<i18n lang="json">
{
  "en": { "choose_month_of": "{month}. Choose another month" },
  "de": { "choose_month_of": "{month}. Anderen Monat auswählen" },
  "es": { "choose_month_of": "{month}. Elegir otro mes" },
  "fr": { "choose_month_of": "{month}. Choisir un autre mois" },
  "ko": { "choose_month_of": "{month}. 다른 월 선택" },
  "pt": { "choose_month_of": "{month}. Escolher outro mês" },
  "uk": { "choose_month_of": "{month}. Вибрати інший місяць" }
}
</i18n>
