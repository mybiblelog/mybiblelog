import type { Browser } from '@playwright/test';
import { test, expect } from '../../fixtures';
import { env } from '../../helpers/env';
import { waitForHydration } from '../../helpers/hydration';

test.describe('SiteNav — ThemeSwitcher', () => {
  test('toolbar theme button is visible on desktop and opens modal', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/today');
    await waitForHydration(page);

    const btn = page.locator('.site-nav__desktop').getByTestId('theme-switcher-toolbar-btn');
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

    await page.locator('.site-nav__desktop').getByTestId('theme-switcher-toolbar-btn').click();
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
    const btn = page.locator('.site-nav__mobile-head').getByTestId('theme-switcher-toolbar-btn');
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

    const btn = page.locator('.site-nav__desktop').getByTestId('language-switcher-toolbar-btn');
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

    await page.locator('.site-nav__desktop').getByTestId('language-switcher-toolbar-btn').click();
    await expect(page.getByTestId('modal')).toBeVisible();

    await page.getByTestId('modal').getByRole('button', { name: 'English' }).click();
    await expect(page.getByTestId('modal')).not.toBeVisible();
  });

  test('toolbar language button is visible in the slim mobile top bar and opens modal', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/today');
    await waitForHydration(page);

    const btn = page.locator('.site-nav__mobile-head').getByTestId('language-switcher-toolbar-btn');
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

    const btn = anonPage.locator('.site-nav__desktop').getByTestId('language-switcher-toolbar-btn');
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

    const bottomNav = page.locator('.site-bottom-nav');
    for (const name of ['Today', 'Bible', 'Checklist', 'Notes']) {
      await expect(bottomNav.getByRole('link', { name, exact: true })).toBeVisible();
    }

    // The middle tab sits under the dev-mode Nuxt devtools pill, which intercepts clicks.
    await bottomNav.getByRole('link', { name: 'Notes', exact: true }).click();
    await expect(page).toHaveURL(/\/notes$/);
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

    await expect(sheet.getByRole('link', { name: 'Calendar' })).toBeVisible();
    await expect(sheet.getByRole('link', { name: 'Insights' })).toBeVisible();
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

  test('does not cover the end of a page', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/today');
    await waitForHydration(page);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

    const barTop = (await page.locator('.site-bottom-nav').boundingBox())!.y;
    const content = (await page.locator('.content-column').first().boundingBox())!;
    expect(content.y + content.height).toBeLessThanOrEqual(barTop + 1);
  });

  test('the bottom nav is hidden on desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/today');
    await waitForHydration(page);

    await expect(page.getByTestId('bottom-nav-more')).toBeHidden();
  });
});

test.describe('SiteNav — mobile guest bar', () => {
  const openAnonPage = async (browser: Browser, width: number, height: number) => {
    const context = await browser.newContext({ viewport: { width, height } });
    await context.addCookies([{ name: 'i18n_redirected', value: 'en', url: env.siteUrl }]);
    return { context, page: await context.newPage() };
  };

  test('keeps the title untruncated and offers Sign Up / Sign In at the bottom', async ({ browser }) => {
    const { context, page } = await openAnonPage(browser, 375, 812);
    await page.goto(env.siteUrl + '/');
    await waitForHydration(page);

    const title = page.locator('.site-nav__mobile-head .site-nav__brand-text');
    await expect(title).toBeVisible();
    expect(await title.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);

    const guestBar = page.getByTestId('bottom-nav-guest');
    await expect(guestBar.getByRole('link', { name: 'Sign Up' })).toBeVisible();
    await guestBar.getByRole('link', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/login$/);

    await context.close();
  });

  test('is hidden on the sign-in and sign-up pages', async ({ browser }) => {
    const { context, page } = await openAnonPage(browser, 375, 812);
    for (const path of ['/login', '/register']) {
      await page.goto(env.siteUrl + path);
      await waitForHydration(page);
      await expect(page.getByTestId('bottom-nav-guest')).toHaveCount(0);
    }
    await context.close();
  });

  test('is hidden on desktop', async ({ browser }) => {
    const { context, page } = await openAnonPage(browser, 1280, 800);
    await page.goto(env.siteUrl + '/');
    await waitForHydration(page);

    await expect(page.getByTestId('bottom-nav-guest')).toBeHidden();
    await context.close();
  });
});
