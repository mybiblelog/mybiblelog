<template>
  <main role="main">
    <article class="content-column mbl-content">
      <nav class="book-breadcrumb" :aria-label="t('breadcrumb_label')">
        <NuxtLink :to="localePath('books-of-the-bible')">
          {{ tg('bookGuides.books_of_the_bible') }}
        </NuxtLink>
        <span aria-hidden="true"> › </span>
        <span>{{ bookName }}</span>
      </nav>

      <h1>{{ t('h1', { book: bookName }) }}</h1>
      <p class="book-section-label">
        {{ metaLine }}
      </p>

      <dl class="book-stats">
        <div class="book-stat">
          <dt>{{ tg('bookGuides.chapters') }}</dt>
          <dd>{{ chapterCount }}</dd>
        </div>
        <div class="book-stat">
          <dt>{{ tg('bookGuides.verses') }}</dt>
          <dd>{{ formatNumber(verseCount) }}</dd>
        </div>
        <div class="book-stat">
          <dt>{{ t('stat.words') }}</dt>
          <dd>{{ formatNumber(wordCount) }}</dd>
        </div>
        <div class="book-stat">
          <dt>{{ tg('bookGuides.reading_time') }}</dt>
          <dd>{{ readingTime }}</dd>
        </div>
      </dl>

      <h2>{{ t('about_heading', { book: bookName }) }}</h2>
      <p>{{ overview }}</p>
      <p>
        <strong>{{ t('well_known') }}</strong> {{ keyPassages.join(' · ') }}
      </p>

      <h2>{{ t('how_long_heading', { book: bookName }) }}</h2>
      <p>
        {{ t('how_long_text', {
          book: bookName,
          chapters: chaptersText(chapterCount),
          verses: versesText(verseCount),
          wpm: WORDS_PER_MINUTE,
          time: readingTime,
        }) }}
        <template v-if="readingMinutes <= 30">
          {{ t('one_sitting') }}
        </template>
      </p>

      <div v-if="chapterCount > 3" class="mbl-box">
        <div class="mbl-table-wrap">
          <table class="mbl-table mbl-table--striped">
            <thead>
              <tr>
                <th>{{ t('pace.header_1') }}</th>
                <th>{{ t('pace.header_2', { book: bookName }) }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="pace in paces" :key="pace.label">
                <td>{{ pace.label }}</td>
                <td>{{ t('days_count', { count: pace.days, n: formatNumber(pace.days) }) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <content-app-callout
        :title="t('callout.title', { book: bookName })"
        :description="isDeuterocanonical ? `${t('callout.description')} ${t('callout.dc_settings')}` : t('callout.description')"
        :list="[
          t('callout.item_1', { book: bookName }),
          t('callout.item_2'),
          t('callout.item_3'),
          t('callout.item_4'),
        ]"
        :button-text="tg('bookGuides.callout.button')"
        :note="tg('bookGuides.callout.note')"
        image-src="/screenshots/en/sc6-book-chapter-progress.webp"
        :image-alt="t('callout.image_alt')"
      />

      <h2>{{ t('chapters_heading', { book: bookName }) }}</h2>
      <p>{{ t('chapters_intro', { book: bookName }) }}</p>
      <ol class="book-chapters">
        <li v-for="chapter in chapters" :key="chapter.number">
          <span class="book-chapter-number">{{ t('chapter_label', { book: bookName, n: chapter.number }) }}</span>
          <span class="book-chapter-verses">{{ versesText(chapter.verses) }}</span>
        </li>
      </ol>

      <h2>{{ t('keep_reading.heading') }}</h2>
      <ul>
        <li v-if="previousBook">
          {{ t('keep_reading.previous') }} <NuxtLink :to="previousBook.path">
            {{ previousBook.name }}
          </NuxtLink>
        </li>
        <li v-if="nextBook">
          {{ t('keep_reading.next') }} <NuxtLink :to="nextBook.path">
            {{ nextBook.name }}
          </NuxtLink>
        </li>
        <li>
          <NuxtLink :to="localePath('books-of-the-bible')">
            {{ t('keep_reading.all_books') }}
          </NuxtLink>
        </li>
        <li>
          <NuxtLink :to="localePath({ name: 'about-slug', params: { slug: 'guide--how-long-does-it-take-to-read-the-bible' } })">
            {{ t('keep_reading.how_long_guide') }}
          </NuxtLink>
        </li>
        <li>
          <NuxtLink :to="localePath({ name: 'about-slug', params: { slug: 'guide--bible-reading-plans-compared' } })">
            {{ t('keep_reading.plans_guide') }}
          </NuxtLink>
        </li>
      </ul>

      <p class="book-footnote">
        {{ isDeuterocanonical ? t('footnote_dc', { wpm: WORDS_PER_MINUTE }) : t('footnote', { wpm: WORDS_PER_MINUTE }) }}
      </p>
    </article>
    <content-page-footer />
  </main>
</template>

<script setup lang="ts">
import { Bible, WORDS_PER_MINUTE, formatReadingTime, getBookReadingMinutes, getBookWordCount, getDaysAtChaptersPerDay, getDaysAtMinutesPerDay, formatKeyPassage, getBookGuide } from '@mybiblelog/shared';
import ContentPageFooter from '~/components/content/PageFooter.vue';
import ContentAppCallout from '~/components/content/ContentAppCallout.vue';
import { loadBookOverviews } from '~/helpers/bible-book-content';

definePageMeta({ contentPage: true });

const route = useRoute();
const { t, locale } = useTranslation('content', { keyPrefix: 'booksOfTheBibleBookPage' });
const { t: tb } = useTranslation('bible');
const { t: tc } = useTranslation('common');
const { t: tg } = useTranslation('content');
const localePath = useLocalePath();
const config = useRuntimeConfig();

const bookIndex = Bible.getBookIndexBySlug(String(route.params.book ?? ''));
const guide = getBookGuide(bookIndex);
if (bookIndex < 1 || !guide) {
  throw createError({ statusCode: 404, message: 'Page not found' });
}

// 'always' keeps the separator on 4-digit numbers (Spanish would otherwise print 1533, unlike the rest of the site)
const formatNumber = (n: number) => n.toLocaleString(locale.value, { useGrouping: 'always' });
const chaptersText = (n: number) => tg('bookGuides.chapters_count', { count: n, n: formatNumber(n) });
const versesText = (n: number) => tg('bookGuides.verses_count', { count: n, n: formatNumber(n) });

const bookName = Bible.getBookName(bookIndex, locale.value);
const testament = Bible.isNewTestament(bookIndex) ? tb('new_testament') : tb('old_testament');
const isDeuterocanonical = guide.section === 'deuterocanonical';
// DC books have no place in the 66-book numbering, so their meta line drops "Book n of 66".
const metaLine = isDeuterocanonical
  ? t('meta_line_dc', { testament, section: tb('book_groups.deuterocanonical') })
  : t('meta_line', { testament, section: tb(`book_groups.${guide.section}`), n: bookIndex });
const chapterCount = Bible.getBookChapterCount(bookIndex);
const verseCount = Bible.getBookVerseCount(bookIndex);
const wordCount = getBookWordCount(bookIndex);
const readingMinutes = getBookReadingMinutes(bookIndex);
const readingTime = formatReadingTime(readingMinutes, { hour: tg('bookGuides.units.hour'), minute: tg('bookGuides.units.minute'), separator: locale.value === 'ko' ? '' : ' ' });
const keyPassages = guide.keyPassages.map(ref => formatKeyPassage(bookIndex, ref, locale.value));

// Only this book's overview goes into the page payload (the locale's full set is code-split).
const { data: overview } = await useAsyncData(
  () => `book-overview-${locale.value}-${bookIndex}`,
  async () => (await loadBookOverviews(locale.value))[bookIndex - 1] ?? '',
);

const chapters = Array.from({ length: chapterCount }, (_, i) => ({
  number: i + 1,
  verses: Bible.getChapterVerseCount(bookIndex, i + 1),
}));

const paces = [1, 2, 3].map(perDay => ({
  label: t('pace.chapters_per_day', { count: perDay, n: perDay }),
  days: getDaysAtChaptersPerDay(bookIndex, perDay),
})).concat([{ label: t('pace.minutes_per_day', { n: 10 }), days: getDaysAtMinutesPerDay(bookIndex, 10) }]);

const bookLink = (index: number | undefined) => (index
  ? { name: Bible.getBookName(index, locale.value), path: localePath({ name: 'books-of-the-bible-book', params: { book: Bible.getBookSlug(index) } }) }
  : null);
// Neighbours come from the same group: common books by bibleOrder, DC books in Catholic canonical order.
const siblingIndices = Bible.getBooksForCanon(true)
  .filter(book => book.deuterocanonical === isDeuterocanonical)
  .map(book => book.bibleOrder);
const position = siblingIndices.indexOf(bookIndex);
const previousBook = bookLink(siblingIndices[position - 1]);
const nextBook = bookLink(siblingIndices[position + 1]);

const siteUrl = config.public.siteUrl as string;
const localeSegment = locale.value === 'en' ? '' : `/${locale.value}`;
const path = `/books-of-the-bible/${Bible.getBookSlug(bookIndex)}`;
const pageUrl = `${siteUrl}${localeSegment}${path}`;
const chaptersTitle = t('chapters_title', { count: chapterCount, n: chapterCount });
const seoTitle = t('seo.title', { book: bookName, chapters: chaptersTitle });
const seoDescription = t('seo.description', { book: bookName });

useContentSeo({
  path,
  locale,
  ogType: 'article',
  seoTitle,
  seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  structuredData: [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: tc('nav.home'), item: `${siteUrl}${localeSegment || '/'}` },
        { '@type': 'ListItem', position: 2, name: tg('bookGuides.books_of_the_bible'), item: `${siteUrl}${localeSegment}/books-of-the-bible` },
        { '@type': 'ListItem', position: 3, name: bookName, item: pageUrl },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: seoTitle,
      description: seoDescription,
      url: pageUrl,
      inLanguage: locale.value,
      about: {
        '@type': 'Book',
        name: bookName,
        isPartOf: { '@type': 'Book', name: tg('bookGuides.books_of_the_bible') },
      },
    },
  ],
});
</script>

<style scoped>
.book-breadcrumb {
  margin-bottom: var(--mbl-space-md);
  font-size: 0.9rem;
  color: var(--mbl-text-muted);
}

.book-section-label {
  color: var(--mbl-text-muted);
}

.book-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--mbl-space-md);
  margin: var(--mbl-space-xl) 0;
}

@mixin mbl-mobile {
  .book-stats { grid-template-columns: repeat(2, 1fr); }
}

.book-stat {
  padding: var(--mbl-space-md);
  border: 1px solid var(--mbl-border);
  border-radius: var(--mbl-radius-xl);
  background: var(--mbl-bg-subtle);
  text-align: center;
}

.book-stat dt {
  font-size: 0.85rem;
  color: var(--mbl-text-muted);
}

.book-stat dd {
  margin: 0;
  font-size: var(--mbl-title-5);
  font-weight: 700;
  color: var(--mbl-text-strong);
}

.mbl-content .book-chapters {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: var(--mbl-space-xs);
  margin: var(--mbl-space-md) 0;
  list-style: none;
}

.book-chapters li {
  display: flex;
  justify-content: space-between;
  margin: 0;
  padding: var(--mbl-space-xs) var(--mbl-space-sm);
  border: 1px solid var(--mbl-border-soft);
  border-radius: var(--mbl-radius-md);
  font-size: 0.9rem;
}

.book-chapter-verses {
  color: var(--mbl-text-muted);
}

.book-footnote {
  margin-top: var(--mbl-space-2xl);
  font-size: 0.85rem;
  color: var(--mbl-text-muted);
}
</style>
