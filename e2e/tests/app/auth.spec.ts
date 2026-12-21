import { test as base, expect } from '@playwright/test';
import { createTestUser, deleteTestUser, login, generateTestEmail, generateRandomString, type TestUser } from '../../helpers/api-client';
import { env } from '../../helpers/env';

/**
 * True UI auth flows (registration, login, logout, password reset request).
 *
 * The auth endpoints are rate limited per IP (e.g. 5 login attempts/minute)
 * unless the request carries the test bypass header, so this file:
 *  - runs serially, and
 *  - injects `x-test-bypass-secret` into all browser requests so repeated
 *    local runs don't trip the limiter. The endpoints behave identically
 *    otherwise (the UI flow under test is unchanged).
 *
 * The full register -> auto-login -> /start flow requires the app to run
 * with REQUIRE_EMAIL_VERIFICATION=false (the Playwright webServer sets this).
 */
const test = base.extend({
  context: async ({ context }, use) => {
    await context.addCookies([
      { name: 'i18n_redirected', value: 'en', url: env.siteUrl },
    ]);
    await context.setExtraHTTPHeaders({ 'x-test-bypass-secret': env.bypassSecret });
    await use(context);
  },
});

test.describe.configure({ mode: 'serial' });

test.describe('Registration', () => {
  test('user can register, skip onboarding, and land on Today', async ({ page }) => {
    const email = generateTestEmail();
    const password = generateRandomString(10);

    await page.goto('/register');
    await expect(page.getByRole('heading', { name: 'Sign Up' })).toBeVisible();

    // Fail fast with a clear message if the app is running with email
    // verification enabled (e.g. a reused dev server started without
    // REQUIRE_EMAIL_VERIFICATION=false) — otherwise registration cannot
    // auto-login and the test would time out waiting for onboarding.
    // The `app-config` element exposes the runtime config once hydrated.
    await page.waitForFunction(() => {
      return document.querySelector('[data-testid="app-config"]') !== null;
    });
    const requireEmailVerification = await page.evaluate(() => {
      const configEl = document.querySelector('[data-testid="app-config"]');
      return configEl?.getAttribute('data-require-email-verification') === 'true';
    });
    if (requireEmailVerification) {
      throw new Error(
        'The app is requiring email verification, so registration cannot auto-login. '
        + 'Restart the dev servers with REQUIRE_EMAIL_VERIFICATION=false (or let Playwright start them).',
      );
    }

    await page.getByRole('textbox', { name: 'Email' }).fill(email);
    await page.getByRole('textbox', { name: 'Password' }).fill(password);
    await page.getByRole('button', { name: 'Sign Up' }).click();

    // With email verification disabled the app logs the user in and
    // sends them to the onboarding wizard.
    await page.getByRole('button', { name: 'Skip Personalization' }).click();
    await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();

    // Cleanup: delete the account via API
    const { token } = await login(email, password);
    await deleteTestUser({ token });
  });

  test('registration validates missing fields', async ({ page }) => {
    await page.goto('/register');
    await page.getByRole('button', { name: 'Sign Up' }).click();
    await expect(page.getByText('This field is required').first()).toBeVisible();

    await page.getByRole('textbox', { name: 'Email' }).fill(generateTestEmail());
    await page.getByRole('button', { name: 'Sign Up' }).click();
    await expect(page.getByText('Must be 8 or more characters')).toBeVisible();
  });
});

test.describe('Login', () => {
  let testUser: TestUser;

  test.beforeAll(async () => {
    testUser = await createTestUser();
  });

  test.afterAll(async () => {
    if (testUser) { await deleteTestUser(testUser); }
  });

  test('user can log in via the UI and log out again', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('textbox', { name: 'Email' }).fill(testUser.email);
    await page.getByRole('textbox', { name: 'Password' }).fill(testUser.password);
    await page.getByRole('button', { name: 'Sign In' }).click();

    // New users land on the onboarding wizard
    await page.getByRole('button', { name: 'Skip Personalization' }).click();
    await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
    // The entry list is client-only, so its presence proves hydration finished
    // (clicking the account menu before hydration does nothing)
    await expect(page.getByTestId('log-entries')).toBeVisible();

    // Log out via the account menu
    const accountButton = page.getByRole('button', { name: 'Account' });
    await accountButton.click();
    await expect(accountButton).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('menuitem', { name: 'Log Out' }).click();
    await expect(page.getByRole('link', { name: 'Sign In', exact: true })).toBeVisible();
  });

  test('login shows validation and bad-credential errors', async ({ page }) => {
    await page.goto('/login');

    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByText('This field is required').first()).toBeVisible();

    await page.getByRole('textbox', { name: 'Email' }).fill(testUser.email);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByText('This field is required')).toBeVisible();

    await page.getByRole('textbox', { name: 'Password' }).fill('not-the-password');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByText('Email or password is incorrect')).toBeVisible();
  });

  test('password reset opens the modal on a pre-filled email step', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('textbox', { name: 'Email' }).fill(testUser.email);
    await page.getByRole('button', { name: 'I forgot my password' }).click();
    // The modal owns the whole reset flow, starting on an email step pre-filled
    // from the login form — the login page stays intact underneath.
    await expect(page.getByTestId('auth-code-email')).toHaveValue(testUser.email);
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
  });
});

test.describe('Auth middleware', () => {
  test('anonymous user is redirected from app pages to login', async ({ page }) => {
    await page.goto('/today');
    await expect(page.getByRole('heading', { name: 'Sign In' })).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('logged-in user is redirected away from guest-only pages to /start', async ({ page }) => {
    // A freshly created user (no `startPage` setting yet) so landing on
    // /start doesn't get bounced further by the start-redirect middleware.
    const testUser = await createTestUser();
    try {
      await page.goto('/login');
      await page.getByRole('textbox', { name: 'Email' }).fill(testUser.email);
      await page.getByRole('textbox', { name: 'Password' }).fill(testUser.password);
      await page.getByRole('button', { name: 'Sign In' }).click();
      await expect(page.getByRole('heading', { name: 'Welcome to your new My Bible Log account!' })).toBeVisible();

      // The `auth: 'guest'` route meta should bounce an already-logged-in
      // user away from /login and /register, back to /start.
      await page.goto('/login');
      await expect(page).toHaveURL(/\/start/);

      await page.goto('/register');
      await expect(page).toHaveURL(/\/start/);
    }
    finally {
      await deleteTestUser(testUser);
    }
  });
});
