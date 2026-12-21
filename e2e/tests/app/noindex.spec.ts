import { test, expect } from '../../fixtures';

// app.vue marks every page that isn't a content page as noindex, so signed-in
// pages stay out of search results without each page opting out.
test.describe('Search indexing (signed in)', () => {
  for (const path of ['/today', '/log', '/books', '/checklist', '/notes']) {
    test(`${path} is noindex`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('head meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    });
  }

  test('content pages stay indexable for signed-in users', async ({ page }) => {
    await page.goto('/faq');
    await expect(page.locator('head meta[name="robots"]')).toHaveCount(0);
  });
});
