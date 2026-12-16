<template>
  <div class="calendar-month">
    <div class="calendar-month-header">
      <div ref="pickerRootRef" class="calendar-month-header-selected-month">
        <calendar-date-indicator
          ref="indicatorRef"
          :selected-date="selectedDate"
          :expanded="pickerOpen"
          @open="togglePicker"
        />
        <calendar-month-picker
          v-if="pickerOpen"
          :year="year"
          :month="month"
          :bounds="pickerBounds"
          @select="selectMonth"
        />
      </div>
      <calendar-date-selector
        :current-date="todayStr"
        :selected-date="selectedDate"
        @date-selected="selectDate"
        @day-selected="selectDay"
      />
    </div>
    <calendar-weekdays />
    <ol class="days-grid">
      <calendar-month-day-item
        v-for="day in days"
        :key="selectedDate + ':' + day.date"
        :day="day"
        :is-today="day.date === todayStr"
        :is-selected="day.date === selectedDay"
        :primary-percentage="day.uniqueVerseCountPercentage"
        :secondary-percentage="day.totalVerseCountPercentage"
        @day-selected="selectDay"
      />
    </ol>
  </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import { buildMonthGrid, getMonthPickerBounds } from '@mybiblelog/shared';
import CalendarMonthDayItem from '~/components/calendar/CalendarMonthDayItem.vue';
import CalendarDateIndicator from '~/components/calendar/CalendarDateIndicator.vue';
import CalendarMonthPicker from '~/components/calendar/CalendarMonthPicker.vue';
import CalendarDateSelector from '~/components/calendar/CalendarDateSelector.vue';
import CalendarWeekdays from '~/components/calendar/CalendarWeekdays.vue';
import type { DateVerseCounts } from '~/stores/date-verse-counts';

const props = defineProps<{
  getDateVerseCounts: (date: string) => DateVerseCounts;
  dailyVerseCountGoal: number;
  trackerStartDate?: string;
  /** Earliest log entry date (YYYY-MM-DD); with the tracker start, sets how far back the month picker reaches. */
  earliestDate?: string;
}>();

const emit = defineEmits<{ daySelected: [date: string | null] }>();

const todayStr = dayjs().format('YYYY-MM-DD');
const selectedDate = ref(dayjs());
const selectedDay = ref(todayStr);

const month = computed(() => Number(selectedDate.value.format('M')));
const year = computed(() => Number(selectedDate.value.format('YYYY')));

const days = computed(() => buildMonthGrid({
  year: year.value,
  month: month.value,
  dailyVerseCountGoal: props.dailyVerseCountGoal,
  trackerStartDate: props.trackerStartDate,
  getDateVerseCounts: props.getDateVerseCounts,
}));

function selectDate(newDate: ReturnType<typeof dayjs>) {
  selectedDate.value = newDate;
  const firstMonthDay = dayjs(newDate).date(1).format('YYYY-MM-DD');
  selectDay(firstMonthDay);
}

const pickerOpen = ref(false);
const pickerRootRef = ref<HTMLElement | null>(null);
const indicatorRef = ref<{ $el: HTMLElement } | null>(null);

const pickerBounds = computed(() => getMonthPickerBounds({
  today: todayStr,
  earliestDates: [props.earliestDate, props.trackerStartDate],
}));

function togglePicker() {
  pickerOpen.value = !pickerOpen.value;
}

function closePicker({ restoreFocus = false } = {}) {
  if (!pickerOpen.value) { return; }
  pickerOpen.value = false;
  if (restoreFocus) { indicatorRef.value?.$el.focus(); }
}

function selectMonth(pickedYear: number, pickedMonth: number) {
  closePicker({ restoreFocus: true });
  selectDate(dayjs(`${pickedYear}-${String(pickedMonth).padStart(2, '0')}-01`));
}

useClickOutside(
  computed(() => (pickerOpen.value ? pickerRootRef.value : null)),
  () => closePicker(),
);
useEscapeKey(() => closePicker({ restoreFocus: true }), pickerOpen);

function selectDay(date: string | null) {
  selectedDay.value = date ?? '';
  emit('daySelected', date);
}
</script>

<style scoped>
.calendar-month { position: relative; color: var(--mbl-text); }
.calendar-month ol, .calendar-month li { padding: 0; margin: 0; list-style: none; }

.calendar-month-header-selected-month { position: relative; }

.calendar-month-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  padding-bottom: var(--mbl-space-lg);
}

/* Anchor the picker to the header instead of the month button, so it spans the calendar. */
@media screen and (max-width: 500px) {
  .calendar-month-header { position: relative; }
  .calendar-month-header-selected-month { position: static; }

  .calendar-month-header .calendar-month-picker {
    top: calc(100% - var(--mbl-space-md) + var(--mbl-space-2xs));
    right: 0;
    left: 0;
    width: auto;
    max-width: none;
  }
}

.day-of-week {
  color: var(--mbl-text-body);
  font-size: 18px;
  padding-bottom: var(--mbl-space-2xs);
  padding-top: var(--mbl-space-xs);
}
.day-of-week, .days-grid { display: grid; grid-template-columns: repeat(7, 1fr); }

.days-grid {
  height: 100%;
  position: relative;
  background-color: var(--mbl-calendar-grid-inner);
  /* stylelint-disable-next-line declaration-property-value-allowed-list -- hairline grid rule, not spacing */
  gap: 1px;
  border: solid 1px var(--mbl-calendar-grid-outer);
  border-radius: var(--mbl-radius-sm);
  overflow: hidden;
}
</style>
