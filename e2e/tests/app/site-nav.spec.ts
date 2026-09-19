import { test, expect } from '../../fixtures';
import { env } from '../../helpers/env';
import { waitForHydration } from '../../helpers/hydration';

test.describe('SiteNav — ThemeSwitcher', () => {
  test('toolbar theme button is visible on desktop and opens modal', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/today');
    await waitForHydration(page);

    const btn = page.getByTestId('theme-switcher-toolbar-btn');
    await expect(btn).toBeVisible();

    await btn.click();
    const modal = page.getByTestId('modal');
    await expect(modal).toBeVisible();
    // Modal contains Light / Dark / System options. Scope to the modal: the
    // toolbar button's aria-label ("System. Choose Theme") would otherwise also
    // match the name lookup.
    await expect(modal.getByRole('button', { name: 'Light' })).toBeVisible();
    await expect(modal.getByRole('button', { name: 'Dark' })).toBeVisible();
    await expect(modal.getByRole('button', { name: 'System' })).toBeVisible();
  });

  test('selecting a theme closes the modal', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/today');
    await waitForHydration(page);

    await page.getByTestId('theme-switcher-toolbar-btn').click();
    await expect(page.getByTestId('modal')).toBeVisible();

    await page.getByTestId('modal').getByRole('button', { name: 'Dark' }).click();
    await expect(page.getByTestId('modal')).not.toBeVisible();
  });

  test('toolbar theme button is visible in the slim mobile top bar and opens modal', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/today');
    await waitForHydration(page);

    // Mobile no longer hides chrome behind a hamburger drawer: the theme
    // switcher's toolbar variant is visible directly in the slim mobile head,
    // same as on desktop.
    const btn = page.getByTestId('theme-switcher-toolbar-btn');
    await expect(btn).toBeVisible();

    await btn.click();
    await expect(page.getByTestId('modal')).toBeVisible();
    await expect(page.getByTestId('modal').getByRole('button', { name: 'Light' })).toBeVisible();
  });
});

test.describe('SiteNav — LanguageSwitcher', () => {
  test('toolbar language button is visible on desktop and opens modal', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/today');
    await waitForHydration(page);

    const btn = page.getByTestId('language-switcher-toolbar-btn');
    await expect(btn).toBeVisible();

    await btn.click();
    await expect(page.getByTestId('modal')).toBeVisible();
    // Modal lists at least English (scope to the modal — the drawer/toolbar
    // language button also surfaces the current language label).
    await expect(page.getByTestId('modal').getByRole('button', { name: 'English' })).toBeVisible();
  });

  test('selecting a language closes the modal', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/today');
    await waitForHydration(page);

    await page.getByTestId('language-switcher-toolbar-btn').click();
    await expect(page.getByTestId('modal')).toBeVisible();

    await page.getByTestId('modal').getByRole('button', { name: 'English' }).click();
    await expect(page.getByTestId('modal')).not.toBeVisible();
  });

  test('toolbar language button is visible in the slim mobile top bar and opens modal', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/today');
    await waitForHydration(page);

    const btn = page.getByTestId('language-switcher-toolbar-btn');
    await expect(btn).toBeVisible();

    await btn.click();
    await expect(page.getByTestId('modal')).toBeVisible();
    await expect(page.getByTestId('modal').getByRole('button', { name: 'English' })).toBeVisible();
  });

  test('language switcher is accessible to anonymous visitors', async ({ browser }) => {
    const anonContext = await browser.newContext();
    await anonContext.addCookies([{ name: 'i18n_redirected', value: 'en', url: env.siteUrl }]);
    const anonPage = await anonContext.newPage();

    await anonPage.setViewportSize({ width: 1280, height: 800 });
    await anonPage.goto(env.siteUrl + '/');
    await waitForHydration(anonPage);

    const btn = anonPage.getByTestId('language-switcher-toolbar-btn');
    await expect(btn).toBeVisible();
    await btn.click();
    await expect(anonPage.getByTestId('modal')).toBeVisible();

    await anonContext.close();
  });
});

test.describe('SiteNav — mobile bottom nav', () => {
  test('shows the primary tabs and navigates between them', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/today');
    await waitForHydration(page);

    await expect(page.getByRole('link', { name: 'Today' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Bible Books' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Calendar' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Notes' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Insights' })).toBeVisible();

    await page.getByRole('link', { name: 'Calendar' }).click();
    await expect(page).toHaveURL(/\/calendar$/);
  });

  test('the More tab opens a sheet reaching every remaining link', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/today');
    await waitForHydration(page);

    const moreBtn = page.getByTestId('bottom-nav-more');
    await expect(moreBtn).toBeVisible();
    await moreBtn.click();

    const sheet = page.locator('#site-nav-more-sheet');
    await expect(sheet).toBeVisible();

    // Chapter Checklist isn't one of the 5 primary bottom-bar tabs, so it must
    // still be reachable from the More sheet — same for account/settings/log out.
    await expect(sheet.getByRole('link', { name: 'Chapter Checklist' })).toBeVisible();
    await expect(sheet.getByRole('link', { name: 'Settings' })).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Log Out' })).toBeVisible();
  });

  test('the More sheet closes on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/today');
    await waitForHydration(page);

    await page.getByTestId('bottom-nav-more').click();
    const sheet = page.locator('#site-nav-more-sheet');
    await expect(sheet).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(sheet).not.toBeVisible();
  });

  test('the bottom nav is hidden on desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/today');
    await waitForHydration(page);

    await expect(page.getByTestId('bottom-nav-more')).toBeHidden();
  });
});
