import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures';
import { seedLogEntries, seedReadingPlanEnrollment } from '../../helpers/seed';
import { BOOK, chapterRange } from '../../helpers/passages';
import { daysAgo } from '../../helpers/dates';
import { waitForHydration } from '../../helpers/hydration';

const PLAN = 'sermon-on-the-mount-3';
const todayPlanCard = (page: Page) =>
  page.locator('[data-testid="today-reading-card"][data-kind="plan"]');

test.describe('Reading plans', () => {
  test('user starts a plan, logs day 1 from Today, and sees it checked on the plan page', async ({ page }) => {
    await page.goto('/plans');
    await waitForHydration(page);
    await page.locator(`[data-testid="plan-catalogue-item"][data-plan-id="${PLAN}"]`).click();

    await expect(page.getByTestId('plan-detail-title')).toHaveText('The Sermon on the Mount in 3 Days');
    await page.getByTestId('plan-start').click();
    await expect(page.getByTestId('plan-detail-headline')).toHaveText('Day 1 of 3');

    await page.goto('/today');
    await waitForHydration(page);
    const card = todayPlanCard(page);
    await expect(card.getByTestId('today-reading-card-title')).toHaveText('The Sermon on the Mount in 3 Days');
    await expect(card.getByTestId('log-entry-passage')).toHaveText('Matthew 5');

    await card.getByTestId('today-reading-card-log-all').click();
    await expect(card).toHaveAttribute('data-done-today', 'true');

    await card.getByTestId('today-reading-card-title').click();
    await expect(page.locator('[data-testid="plan-day"][data-day="1"]')).toHaveAttribute('data-done', 'true');
    await expect(page.locator('[data-testid="plan-day"][data-day="2"]')).not.toHaveAttribute('data-done');
  });

  test('finishing the last day shows the plan achievement, and leaving needs confirmation', async ({ page, api }) => {
    await seedReadingPlanEnrollment(api, { planId: PLAN, startDate: daysAgo(2) });
    await seedLogEntries(api, [
      { date: daysAgo(2), ...chapterRange(BOOK.MATTHEW, 5) },
      { date: daysAgo(1), ...chapterRange(BOOK.MATTHEW, 6) },
    ]);

    await page.goto('/today');
    await waitForHydration(page);
    const card = todayPlanCard(page);
    await expect(card.getByTestId('log-entry-passage')).toHaveText('Matthew 7');
    await card.getByTestId('today-reading-card-log-all').click();
    await expect(page.getByTestId('achievements-modal')).toContainText('Plan Complete!');
    await expect(page.getByTestId('achievements-modal')).toContainText('The Sermon on the Mount in 3 Days');
    await page.getByTestId('achievements-ok').click();

    await page.goto(`/plans/${PLAN}`);
    await waitForHydration(page);
    await expect(page.getByTestId('plan-detail-headline')).toContainText('Finished on');
    await page.getByTestId('plan-leave').click();
    await page.getByTestId('dialog-confirm').click();
    await expect(page.getByTestId('plan-detail-start')).toBeVisible();
  });
});
