import { test, expect } from '../../fixtures';
import { env } from '../../helpers/env';
import { waitForHydration } from '../../helpers/hydration';

test.describe('/feedback page', () => {
  test('form is visible for anonymous visitors', async ({ browser }) => {
    const anonContext = await browser.newContext();
    await anonContext.addCookies([{ name: 'i18n_redirected', value: 'en', url: env.siteUrl }]);
    const anonPage = await anonContext.newPage();

    await anonPage.goto(env.siteUrl + '/feedback');
    await expect(anonPage.getByTestId('feedback-form')).toBeVisible();
    await expect(anonPage.getByTestId('feedback-email')).toBeEnabled();
    await expect(anonPage.getByTestId('feedback-kind')).toBeVisible();
    await expect(anonPage.getByTestId('feedback-message')).toBeVisible();
    await expect(anonPage.getByTestId('feedback-submit')).toBeVisible();

    await anonContext.close();
  });

  test('form is visible for logged-in users with email pre-filled and locked', async ({ page }) => {
    await page.goto('/feedback');

    await expect(page.getByTestId('feedback-form')).toBeVisible();
    await expect(page.getByTestId('feedback-email')).toBeDisabled();
    await expect(page.getByTestId('feedback-kind')).toBeVisible();
    await expect(page.getByTestId('feedback-message')).toBeVisible();
    await expect(page.getByTestId('feedback-submit')).toBeVisible();
  });

  test('shows a field error for an empty message without calling the API, and clears it on edit', async ({ page }) => {
    await page.goto('/feedback');
    await waitForHydration(page);

    let posted = false;
    page.on('request', (request) => {
      if (request.url().includes('/api/feedback') && request.method() === 'POST') { posted = true; }
    });

    await page.getByTestId('feedback-submit').click();
    const messageError = page.getByTestId('feedback-message-error');
    await expect(messageError).toHaveText('Please enter your feedback.');
    expect(posted).toBe(false);

    await page.getByTestId('feedback-message').fill('now with content');
    await expect(messageError).toHaveCount(0);
  });
});

test.describe('Feedback link in the account menu', () => {
  test('is absent for anonymous visitors', async ({ browser }) => {
    const anonContext = await browser.newContext();
    await anonContext.addCookies([{ name: 'i18n_redirected', value: 'en', url: env.siteUrl }]);
    const anonPage = await anonContext.newPage();

    await anonPage.goto(env.siteUrl + '/');
    await expect(anonPage.getByRole('heading', { level: 1 })).toBeVisible();
    // The marketing footer has its own feedback link; the account menu's is what's under test.
    await expect(anonPage.getByRole('navigation', { name: 'main navigation' }).getByRole('link', { name: 'Give Feedback' })).toHaveCount(0);

    await anonContext.close();
  });

  test('opens the feedback page for logged-in users, who can submit feedback', async ({ page }) => {
    await page.goto('/today');
    await waitForHydration(page);

    const accountButton = page.getByRole('button', { name: 'Account' });
    await accountButton.click();
    await page.getByRole('menuitem', { name: 'Give Feedback' }).click();
    await expect(page).toHaveURL(/\/feedback$/);
    await waitForHydration(page);

    // Email is pre-filled and locked for logged-in users
    await expect(page.getByTestId('feedback-email')).toBeDisabled();

    await page.getByTestId('feedback-kind').selectOption('feature');
    await page.getByTestId('feedback-message').fill('e2e test feedback message');

    const responsePromise = page.waitForResponse(response =>
      response.url().includes('/api/feedback') && response.request().method() === 'POST');
    await page.getByTestId('feedback-submit').click();
    const response = await responsePromise;
    expect(response.ok()).toBe(true);
  });

  test('is in the account section of the mobile drawer', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/today');
    await waitForHydration(page);

    // exact: the log-entry action toggles are labelled "Open menu"
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await page.locator('#site-nav-drawer').getByRole('link', { name: 'Give Feedback' }).click();
    await expect(page).toHaveURL(/\/feedback$/);
    await expect(page.getByTestId('feedback-form')).toBeVisible();
  });
});
