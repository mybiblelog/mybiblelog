import { test, expect } from '../../fixtures';
import { seedLogEntries, setSettings } from '../../helpers/seed';
import { verseId, BOOK } from '../../helpers/passages';
import { today, isoDate } from '../../helpers/dates';

/** First day of the current month (local time). */
const firstOfMonth = (): string => {
  const date = new Date();
  date.setDate(1);
  return isoDate(date);
};

test.describe('Calendar page', () => {
  test('seeded days show progress and goal state', async ({ page, api }) => {
    await setSettings(api, { dailyVerseCountGoal: 30 });
    // Genesis 1 has 31 verses, exceeding the goal of 30
    await seedLogEntries(api, [
      { date: today(), startVerseId: verseId(BOOK.GENESIS, 1, 1), endVerseId: verseId(BOOK.GENESIS, 1, 31) },
    ]);

    await page.goto('/calendar');
    const todayCell = page.locator(`[data-testid="calendar-day"][data-date="${today()}"]`);
    // The per-day verse counts are computed client-side in chunks; allow extra time
    await expect(todayCell).toHaveAttribute('data-goal-met', 'true', { timeout: 15_000 });
    await expect(todayCell).toHaveAttribute('data-secondary-percentage', /^\d+(\.\d+)?$/);

    // Today is selected by default and lists its entries
    const dayEntries = page.getByTestId('calendar-day-entries');
    await expect(dayEntries).toHaveAttribute('data-date', today());
    await expect(dayEntries.getByTestId('log-entry-passage')).toHaveText(/Genesis 1/);
    await expect(page.getByTestId('calendar-selected-verse-count')).toHaveAttribute('data-verse-count', '31');
  });

  test('selecting another day shows its entries', async ({ page, api }) => {
    test.skip(firstOfMonth() === today(), 'needs two distinct days in the current month');

    await seedLogEntries(api, [
      { date: today(), startVerseId: verseId(BOOK.GENESIS, 1, 1), endVerseId: verseId(BOOK.GENESIS, 1, 10) },
      { date: firstOfMonth(), startVerseId: verseId(BOOK.EXODUS, 1, 1), endVerseId: verseId(BOOK.EXODUS, 1, 5) },
    ]);

    await page.goto('/calendar');
    await page.locator(`[data-testid="calendar-day"][data-date="${firstOfMonth()}"]`).click();

    const dayEntries = page.getByTestId('calendar-day-entries');
    await expect(dayEntries).toHaveAttribute('data-date', firstOfMonth());
    await expect(dayEntries.getByTestId('log-entry-passage')).toHaveText(/Exodus 1:1-5/);
    await expect(page.getByTestId('calendar-selected-verse-count')).toHaveAttribute('data-verse-count', '5');
  });

  test('user can add an entry for a past date from the calendar', async ({ page }) => {
    test.skip(firstOfMonth() === today(), 'needs a past day in the current month');

    await page.goto('/calendar');
    await page.locator(`[data-testid="calendar-day"][data-date="${firstOfMonth()}"]`).click();
    await page.getByTestId('calendar-add-entry').click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    // The date is pre-filled with the selected day
    await expect(page.getByTestId('log-entry-editor-date')).toHaveValue(firstOfMonth());

    await dialog.getByLabel('Book').selectOption('Genesis');
    await dialog.getByLabel('Start Chapter').selectOption('1');
    await dialog.getByLabel('Start Verse').selectOption('1');
    await dialog.getByLabel('End Chapter').selectOption('1');
    await dialog.getByLabel('End Verse').selectOption('10');
    await page.getByTestId('log-entry-editor-submit').click();

    const dayEntries = page.getByTestId('calendar-day-entries');
    await expect(dayEntries.getByTestId('log-entry-passage')).toHaveText(/Genesis 1:1-10/);
  });

  test('user can delete an entry from the calendar', async ({ page, api }) => {
    await seedLogEntries(api, [
      { date: today(), startVerseId: verseId(BOOK.GENESIS, 1, 1), endVerseId: verseId(BOOK.GENESIS, 1, 10) },
    ]);

    await page.goto('/calendar');
    const dayEntries = page.getByTestId('calendar-day-entries');
    const entry = dayEntries.getByTestId('log-entry').first();
    await entry.getByTestId('action-menu-toggle').click();
    await page.getByTestId('action-menu-item').filter({ hasText: 'Delete' }).click();
    await page.getByTestId('dialog-confirm').click();

    await expect(dayEntries.getByTestId('log-entry')).toHaveCount(0);
    await expect(page.getByTestId('calendar-selected-verse-count')).toHaveAttribute('data-verse-count', '0');
  });

  test('user can navigate between months', async ({ page }) => {
    await page.goto('/calendar');
    const days = page.getByTestId('calendar-day');
    await expect(days.first()).toBeVisible();

    // Previous month: no current-month day matches today's date anymore
    await page.getByTestId('calendar-prev-month').click();
    await expect(page.locator(`[data-testid="calendar-day"][data-date="${today()}"][data-current-month="true"]`)).toHaveCount(0);

    // Back to the current month
    await page.getByTestId('calendar-today').click();
    await expect(page.locator(`[data-testid="calendar-day"][data-date="${today()}"][data-current-month="true"]`)).toHaveCount(1);

    // Next month: from the current month, no current-month day matches today's date
    await page.getByTestId('calendar-next-month').click();
    await expect(page.locator(`[data-testid="calendar-day"][data-date="${today()}"][data-current-month="true"]`)).toHaveCount(0);
  });

  test('user can jump to a month years back with the month picker', async ({ page, api }) => {
    // An entry three years back puts that year inside the picker's range.
    const thisYear = new Date().getFullYear();
    const targetYear = thisYear - 3;
    const entryDate = `${targetYear}-03-15`;
    await seedLogEntries(api, [
      { date: entryDate, startVerseId: verseId(BOOK.GENESIS, 1, 1), endVerseId: verseId(BOOK.GENESIS, 1, 5) },
    ]);

    await page.goto('/calendar');
    await expect(page.getByTestId('calendar-day').first()).toBeVisible();

    await page.getByTestId('calendar-month-picker-toggle').click();
    const picker = page.getByTestId('calendar-month-picker');
    await expect(picker).toBeVisible();

    await picker.getByTestId('calendar-month-picker-year-toggle').click();
    await picker.locator(`[data-testid="calendar-month-picker-year"][data-year="${targetYear}"]`).click();
    await picker.locator(`[data-testid="calendar-month-picker-month"][data-month="${targetYear}-03"]`).click();

    await expect(picker).toBeHidden();
    await expect(page.getByTestId('calendar-selected-year')).toHaveText(String(targetYear));
    await expect(page.locator(`[data-testid="calendar-day"][data-date="${targetYear}-03-01"][data-current-month="true"]`)).toHaveCount(1);

    await page.locator(`[data-testid="calendar-day"][data-date="${entryDate}"]`).click();
    await expect(page.getByTestId('calendar-selected-verse-count')).toHaveAttribute('data-verse-count', '5');
  });

  test('the month picker closes on Escape', async ({ page }) => {
    await page.goto('/calendar');
    await page.getByTestId('calendar-month-picker-toggle').click();
    await expect(page.getByTestId('calendar-month-picker')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('calendar-month-picker')).toBeHidden();
    await expect(page.getByTestId('calendar-month-picker-toggle')).toBeFocused();
  });

  test('phone-width header keeps the month and nav on one line, with a full-width picker', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/calendar');

    const toggle = page.getByTestId('calendar-month-picker-toggle');
    await toggle.click();
    const picker = page.getByTestId('calendar-month-picker');
    await expect(picker).toBeVisible();

    const toggleBox = (await toggle.boundingBox())!;
    const nextBox = (await page.getByTestId('calendar-next-month').boundingBox())!;
    const nextMiddle = nextBox.y + nextBox.height / 2;
    expect(nextMiddle).toBeGreaterThan(toggleBox.y);
    expect(nextMiddle).toBeLessThan(toggleBox.y + toggleBox.height);

    const pickerBox = (await picker.boundingBox())!;
    const headerBox = (await page.locator('.calendar-month-header').boundingBox())!;
    expect(pickerBox.x).toBeCloseTo(headerBox.x, 0);
    expect(pickerBox.width).toBeCloseTo(headerBox.width, 0);
  });

  test('days before the tracker start date show the before-tracker-start state', async ({ page, api }) => {
    // Mid-month date, so there's guaranteed to be a current-month day right before it.
    const midMonth = new Date();
    midMonth.setDate(10);
    const lookBackDate = isoDate(midMonth);

    const dayBeforeStart = new Date(midMonth);
    dayBeforeStart.setDate(dayBeforeStart.getDate() - 1);

    await setSettings(api, { lookBackDate });

    await page.goto('/calendar');

    const startDay = page.locator(`[data-testid="calendar-day"][data-date="${lookBackDate}"]`);
    await expect(startDay).toHaveClass(/calendar-day--tracker-start/);

    const beforeStartCell = page.locator(`[data-testid="calendar-day"][data-date="${isoDate(dayBeforeStart)}"]`);
    await expect(beforeStartCell).toHaveClass(/calendar-day--before-tracker-start/);
  });
});
