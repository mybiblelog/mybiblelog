import { Bible } from '@mybiblelog/shared';

/*
 * `/read/:book/:chapter` takes a numeric chapter; run after `valid-book`. A
 * hand-typed chapter past the end of the book would otherwise reach the
 * verse lookups as a nonexistent range, so send it to the book's page.
 */
export default defineNuxtRouteMiddleware((to) => {
  const localePath = useLocalePath();
  const bookIndex = Number('book' in to.params ? to.params.book : NaN);
  const raw = 'chapter' in to.params ? String(to.params.chapter) : '';
  const chapterIndex = Number(raw);
  const isValidChapter = /^\d+$/.test(raw) &&
    chapterIndex >= 1 &&
    chapterIndex <= Bible.getBookChapterCount(bookIndex);
  if (!isValidChapter) {
    return navigateTo(localePath({ name: 'books-book', params: { book: bookIndex } }));
  }
});
