import { describe, expect, it } from 'vitest';
import dayjs from 'dayjs';
import {
  buildMonthGrid,
  getMonthPickerBounds,
  getYearPage,
  isPickerMonthSelectable,
  isPickerYearSelectable,
} from './calendar.ts';

const noCounts = () => ({ unique: 0, total: 0 });

describe('buildMonthGrid', () => {
  it('includes every day of the target month flagged as current', () => {
    const grid = buildMonthGrid({
      year: 2024,
      month: 2, // leap February
      dailyVerseCountGoal: 10,
      getDateVerseCounts: noCounts,
    });
    const currentMonth = grid.filter(d => d.isCurrentMonth);
    expect(currentMonth).toHaveLength(29);
    expect(currentMonth[0].date).toBe('2024-02-01');
    expect(currentMonth[28].date).toBe('2024-02-29');
  });

  it('pads to whole Monday-start weeks', () => {
    const grid = buildMonthGrid({
      year: 2024,
      month: 6,
      dailyVerseCountGoal: 10,
      getDateVerseCounts: noCounts,
    });
    expect(grid.length % 7).toBe(0);
    // First cell must be a Monday.
    expect(dayjs(grid[0].date).day()).toBe(1);
  });

  it('computes progress percentages against the goal', () => {
    const grid = buildMonthGrid({
      year: 2024,
      month: 6,
      dailyVerseCountGoal: 20,
      getDateVerseCounts: date => (date === '2024-06-15' ? { unique: 10, total: 30 } : noCounts()),
    });
    const day = grid.find(d => d.date === '2024-06-15');
    expect(day?.uniqueVerseCountPercentage).toBe(50);
    expect(day?.totalVerseCountPercentage).toBe(150);
  });

  it('flags days relative to the tracker start date', () => {
    const grid = buildMonthGrid({
      year: 2024,
      month: 6,
      dailyVerseCountGoal: 10,
      trackerStartDate: '2024-06-10',
      getDateVerseCounts: noCounts,
    });
    expect(grid.find(d => d.date === '2024-06-05')?.isBeforeTrackerStartDate).toBe(true);
    expect(grid.find(d => d.date === '2024-06-10')?.isTrackerStartDate).toBe(true);
    expect(grid.find(d => d.date === '2024-06-20')?.isBeforeTrackerStartDate).toBe(false);
  });
});

describe('getMonthPickerBounds', () => {
  it('spans from the earliest given date to the current month', () => {
    expect(getMonthPickerBounds({
      today: '2026-12-12',
      earliestDates: ['2021-03-04', undefined, '2023-01-01', null],
    })).toEqual({ minYear: 2021, maxYear: 2026, maxMonth: 12 });
  });

  it('falls back to the current year when there is no earlier data', () => {
    expect(getMonthPickerBounds({ today: '2026-05-01' })).toEqual({
      minYear: 2026,
      maxYear: 2026,
      maxMonth: 5,
    });
  });

  it('ignores dates after today', () => {
    expect(getMonthPickerBounds({ today: '2026-05-01', earliestDates: ['2027-01-01'] }).minYear).toBe(2026);
  });
});

describe('isPickerMonthSelectable / isPickerYearSelectable', () => {
  const bounds = { minYear: 2020, maxYear: 2026, maxMonth: 5 };

  it('allows every month in past years within bounds', () => {
    expect(isPickerMonthSelectable(bounds, 2020, 1)).toBe(true);
    expect(isPickerMonthSelectable(bounds, 2025, 12)).toBe(true);
  });

  it('blocks months after the current month', () => {
    expect(isPickerMonthSelectable(bounds, 2026, 5)).toBe(true);
    expect(isPickerMonthSelectable(bounds, 2026, 6)).toBe(false);
  });

  it('blocks years outside the bounds', () => {
    expect(isPickerYearSelectable(bounds, 2019)).toBe(false);
    expect(isPickerYearSelectable(bounds, 2027)).toBe(false);
    expect(isPickerMonthSelectable(bounds, 2019, 6)).toBe(false);
  });
});

describe('getYearPage', () => {
  it('ends the first page at the anchor year', () => {
    const page = getYearPage(2026, 2026);
    expect(page).toHaveLength(12);
    expect(page[0]).toBe(2015);
    expect(page[11]).toBe(2026);
  });

  it('returns the same page for every year on it', () => {
    const page = getYearPage(2026, 2026);
    for (const year of page) expect(getYearPage(year, 2026)).toEqual(page);
  });

  it('steps forward a page from the year after an older page', () => {
    const olderPage = getYearPage(2014, 2026);
    expect(getYearPage(olderPage[11]! + 1, 2026)).toEqual(getYearPage(2026, 2026));
  });

  it('steps back a whole page for older years', () => {
    const page = getYearPage(2014, 2026);
    expect(page[0]).toBe(2003);
    expect(page[11]).toBe(2014);
  });

  it('honours a custom page size', () => {
    expect(getYearPage(2026, 2026, 4)).toEqual([2023, 2024, 2025, 2026]);
  });
});
