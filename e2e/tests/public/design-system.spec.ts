import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * The /design-system showcase exists only in dev builds, so these specs skip
 * themselves when the target doesn't serve it.
 */
const openShowcase = async (page: Page, query = '') => {
  const response = await page.goto(`/design-system${query}`);
  test.skip(response?.status() === 404, 'production builds drop this route');
  // A cold dev server can take a while to compile and hydrate this route.
  await expect(page.getByTestId('ds-measurements').locator('tbody tr')).not.toHaveCount(0, { timeout: 15_000 });
};

const boxOf = (page: Page, column: string, control: string) =>
  page.getByTestId(column).locator(`[data-measure="${control}"]`).evaluate((element) => {
    const { height } = element.getBoundingClientRect();
    return { height: Math.round(height), radius: getComputedStyle(element).borderTopLeftRadius };
  });

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: 'i18n_redirected', value: 'en', url: baseURL! }]);
  await context.route(/fonts\.(googleapis|gstatic)\.com/, route => route.abort());
});

test.describe('Design system showcase', () => {
  test('shows every shared class and token', async ({ page }) => {
    await openShowcase(page);

    const missing = await page.evaluate(() => {
      const flatten = (rules: CSSRuleList): CSSStyleRule[] => Array.from(rules).flatMap((rule) => {
        if (rule instanceof CSSStyleRule) { return [rule]; }
        return 'cssRules' in rule ? flatten((rule as CSSGroupingRule).cssRules) : [];
      });
      const rules = Array.from(document.styleSheets)
        .filter(sheet => !sheet.href?.includes('fonts.googleapis'))
        .map(sheet => flatten(sheet.cssRules))
        .find(sheetRules => sheetRules.some(rule => rule.style.getPropertyValue('--mbl-bg')))!;
      const classes = new Set(rules.flatMap(rule => rule.selectorText.match(/\.(mbl-[\w-]+|phone-frame)/g) ?? []));
      return [...classes].filter(name => !document.querySelector(`.ds ${name}`));
    });
    expect(missing).toEqual([]);

    const tokens = page.getByTestId('ds-tokens');
    await expect(tokens.getByRole('row', { name: '--mbl-app-canvas-bg' })).toContainText('#000');
    // Declared only by the dark theme
    await expect(tokens.getByRole('row', { name: '--mbl-menu-border' })).toContainText('not set');
  });

  test('previews dark mode, native controls included', async ({ page }) => {
    await openShowcase(page, '?theme=dark');
    const html = page.locator('html');
    await expect(html).toHaveCSS('color-scheme', 'dark');
    await expect(html).toHaveCSS('background-color', 'rgb(0, 0, 0)');

    await page.getByLabel('Theme', { exact: true }).selectOption('light');
    await expect(html).toHaveCSS('color-scheme', 'light');
    await expect(html).toHaveCSS('background-color', 'rgb(250, 250, 250)');
    await expect(page).toHaveURL(/theme=light/);
  });

  test('previews a font pairing on the whole document', async ({ page }) => {
    await openShowcase(page);
    await page.getByTestId('ds-font-source').getByRole('button', { name: 'Preview' }).click();

    await expect(page.locator('body')).toHaveCSS('font-family', /^"Source Sans 3"/);
    await expect(page.getByTestId('ds-font-css')).toContainText('Source Serif 4');

    await page.getByTestId('ds-open-modal').click();
    await expect(page.getByTestId('modal').locator('.mbl-modal__title')).toHaveCSS('font-family', /^"Source Serif 4"/);
  });

  test('compares current and proposed form controls', async ({ page }) => {
    await openShowcase(page);

    const proposed = { height: 40, radius: '12px' };
    for (const control of ['Input', 'Button', 'Select', 'File picker']) {
      expect(await boxOf(page, 'ds-next', control), control).toEqual(proposed);
    }
    const current = await boxOf(page, 'ds-current', 'Button');
    expect(current.radius).toBe('999px');

    const formsButton = page.getByTestId('ds-forms-fields').getByRole('button', { name: 'Save' });
    await expect(formsButton).toHaveCSS('border-radius', '999px');
    await page.getByLabel('Proposed forms').check();
    await expect(formsButton).toHaveCSS('border-radius', '12px');
    expect(await boxOf(page, 'ds-current', 'Button')).toEqual(current);
    // The current select's height comes from em padding and line-height, so it
    // varies with the fallback font each machine renders; only the proposed
    // 2.5rem is fixed. Read the current height the way the table does.
    const currentSelect = await page.getByTestId('ds-current').locator('[data-measure="Select"]')
      .evaluate(element => Math.round(element.getBoundingClientRect().height * 10) / 10);
    await expect(page.getByTestId('ds-measurements').getByRole('row', { name: /^Select / }))
      .toContainText(`${currentSelect}px → 40px`);
    await expect(page.getByTestId('ds-measurements').getByRole('row', { name: /^Button, danger/ })).toContainText('3.61:1 → 5.04:1');
  });
});
