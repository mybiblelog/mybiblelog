import { expect, type Page } from '@playwright/test';

/**
 * Drives the passage picker (book list → chapter → verses), wherever it is
 * shown. Verses are tapped in order: one verse narrows the whole chapter to
 * that verse, a second makes a range.
 */
export async function pickPassage(
  page: Page,
  { book, chapter, verses = [] }: { book: number; chapter: number; verses?: number[] },
) {
  const picker = page.getByTestId('passage-picker');
  await expect(picker).toBeVisible();
  await picker.getByTestId(`passage-picker-book-${book}`).click();
  await picker.getByTestId(`passage-picker-chapter-${chapter}`).click();
  for (const verse of verses) {
    await picker.getByTestId(`passage-picker-verse-${verse}`).click();
  }
  await picker.getByTestId('passage-picker-confirm').click();
  await expect(picker).not.toBeVisible();
}

/** Opens the picker on the current passage and re-taps verses within its chapter. */
export async function changeVerses(page: Page, verses: number[]) {
  await page.getByTestId('passage-field').click();
  const picker = page.getByTestId('passage-picker');
  for (const verse of verses) {
    await picker.getByTestId(`passage-picker-verse-${verse}`).click();
  }
  await picker.getByTestId('passage-picker-confirm').click();
  await expect(picker).not.toBeVisible();
}
