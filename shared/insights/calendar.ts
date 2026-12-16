import dayjs from 'dayjs';
import weekday from 'dayjs/plugin/weekday.js';
import type { DateVerseCounts } from './date-verse-counts.ts';

dayjs.extend(weekday);

/**
 * A single cell in a month grid. Days inside the target month carry verse-count
 * progress; padding days from adjacent months only carry a date and flag.
 */
export type MonthGridDay = {
  date: string; // YYYY-MM-DD
  isCurrentMonth: boolean;
  uniqueVerseCountPercentage?: number;
  totalVerseCountPercentage?: number;
  isBeforeTrackerStartDate?: boolean;
  isTrackerStartDate?: boolean;
};

export type BuildMonthGridInput = {
  year: number;
  month: number; // 1-12
  dailyVerseCountGoal: number;
  trackerStartDate?: string;
  /** Resolves the unique/total verses read on a given YYYY-MM-DD date. */
  getDateVerseCounts: (date: string) => DateVerseCounts;
};

const formatDay = (year: number, month: number, day: number): string =>
  dayjs(`${year}-${month}-${day}`).format('YYYY-MM-DD');

const buildCurrentMonthDays = ({
  year,
  month,
  dailyVerseCountGoal,
  trackerStartDate,
  getDateVerseCounts,
}: BuildMonthGridInput): MonthGridDay[] => {
  const numberOfDays = dayjs(`${year}-${month}-01`).daysInMonth();
  return [...Array(numberOfDays)].map((_, index) => {
    const date = formatDay(year, month, index + 1);
    const { unique, total } = getDateVerseCounts(date);
    return {
      date,
      isCurrentMonth: true,
      uniqueVerseCountPercentage: (unique / dailyVerseCountGoal) * 100,
      totalVerseCountPercentage: (total / dailyVerseCountGoal) * 100,
      isBeforeTrackerStartDate: trackerStartDate ? date < trackerStartDate : false,
      isTrackerStartDate: trackerStartDate ? date === trackerStartDate : false,
    };
  });
};

const buildPreviousMonthDays = (year: number, month: number, firstDate: string): MonthGridDay[] => {
  const firstWeekday = dayjs(firstDate).weekday();
  const previousMonth = dayjs(`${year}-${month}-01`).subtract(1, 'month');

  // Weeks start on Monday; Sunday (weekday 0) needs six leading padding days.
  const visibleDays = firstWeekday ? firstWeekday - 1 : 6;
  const lastMondayDayOfMonth = dayjs(firstDate).subtract(visibleDays, 'day').date();

  return [...Array(visibleDays)].map((_, index) => ({
    date: dayjs(
      `${previousMonth.year()}-${previousMonth.month() + 1}-${lastMondayDayOfMonth + index}`,
    ).format('YYYY-MM-DD'),
    isCurrentMonth: false,
  }));
};

const buildNextMonthDays = (year: number, month: number, lastDate: string): MonthGridDay[] => {
  const lastWeekday = dayjs(lastDate).weekday();
  const nextMonth = dayjs(`${year}-${month}-01`).add(1, 'month');
  const visibleDays = lastWeekday ? 7 - lastWeekday : lastWeekday;

  return [...Array(visibleDays)].map((_, index) => ({
    date: dayjs(`${nextMonth.year()}-${nextMonth.month() + 1}-${index + 1}`).format('YYYY-MM-DD'),
    isCurrentMonth: false,
  }));
};

/**
 * Builds the full grid of days for a calendar month — leading days from the
 * previous month, the month itself (with verse-count progress), and trailing
 * days from the next month — so the grid always fills complete Monday-start
 * weeks. Pure aside from `getDateVerseCounts`, which the caller supplies.
 */
export const buildMonthGrid = (input: BuildMonthGridInput): MonthGridDay[] => {
  const currentMonthDays = buildCurrentMonthDays(input);
  const firstDate = currentMonthDays[0]!.date;
  const lastDate = currentMonthDays[currentMonthDays.length - 1]!.date;
  return [
    ...buildPreviousMonthDays(input.year, input.month, firstDate),
    ...currentMonthDays,
    ...buildNextMonthDays(input.year, input.month, lastDate),
  ];
};

/**
 * Selectable range for a month/year jump picker. `minYear` reaches back to the
 * oldest year the user has data for; nothing after the current month is
 * selectable, since there is nothing to look at there yet.
 */
export type MonthPickerBounds = {
  minYear: number;
  maxYear: number;
  /** Last selectable month (1-12) in `maxYear`. */
  maxMonth: number;
};

export type GetMonthPickerBoundsInput = {
  /** Today as YYYY-MM-DD. */
  today: string;
  /** Candidate early dates (YYYY-MM-DD), e.g. the earliest log entry and the tracker start date. */
  earliestDates?: ReadonlyArray<string | null | undefined>;
};

export const getMonthPickerBounds = ({
  today,
  earliestDates = [],
}: GetMonthPickerBoundsInput): MonthPickerBounds => {
  const todayDate = dayjs(today);
  const maxYear = todayDate.year();
  let minYear = maxYear;
  for (const date of earliestDates) {
    if (!date) continue;
    const year = dayjs(date).year();
    if (Number.isFinite(year) && year < minYear) minYear = year;
  }
  return { minYear, maxYear, maxMonth: todayDate.month() + 1 };
};

export const isPickerYearSelectable = (bounds: MonthPickerBounds, year: number): boolean =>
  year >= bounds.minYear && year <= bounds.maxYear;

export const isPickerMonthSelectable = (
  bounds: MonthPickerBounds,
  year: number,
  month: number,
): boolean =>
  isPickerYearSelectable(bounds, year) && (year < bounds.maxYear || month <= bounds.maxMonth);

/** Number of years shown per page in a picker's year grid (a 3×4 or 4×3 grid). */
export const YEAR_PAGE_SIZE = 12;

/**
 * The page of years that contains `year`. Pages are anchored so `anchorYear`
 * (normally the current year) is the last cell of its page; the first page a
 * user sees then ends at the present and older pages step back from there.
 */
export const getYearPage = (
  year: number,
  anchorYear: number,
  pageSize: number = YEAR_PAGE_SIZE,
): number[] => {
  const pagesBack = Math.floor((anchorYear - year) / pageSize);
  const lastYear = anchorYear - pagesBack * pageSize;
  const firstYear = lastYear - pageSize + 1;
  return Array.from({ length: pageSize }, (_, index) => firstYear + index);
};
