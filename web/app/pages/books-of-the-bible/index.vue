<template>
  <main role="main">
    <article class="content-column mbl-content">
      <h1>{{ t('h1') }}</h1>
      <p>
        {{ t('intro_1', {
          books: booksText(books.length),
          ot: booksText(groups[0]!.books.length),
          nt: booksText(groups[1]!.books.length),
          chapters: chaptersText(totalChapters),
          verses: versesText(totalVerses),
          hours: t('hours_count', { n: formatNumber(totalHours) }, totalHours),
        }) }}
      </p>
      <i18n-t scope="global" :keypath="scopedKey('intro_2')" tag="p">
        <template #link>
          <NuxtLink :to="localePath({ name: 'about-slug', params: { slug: 'guide--how-long-does-it-take-to-read-the-bible' } })">
            {{ t('intro_2_link') }}
          </NuxtLink>
        </template>
      </i18n-t>

      <section v-for="group in groups" :key="group.testament">
        <h2>{{ t('testament_heading', { testament: group.label, books: booksText(group.books.length) }) }}</h2>
        <template v-for="section in group.sections" :key="section.name">
          <h3>{{ t(`section.${section.name}`) }}</h3>
          <div class="mbl-box">
            <div class="mbl-table-wrap">
              <table class="mbl-table mbl-table--striped">
                <thead>
                  <tr>
                    <th>{{ t('table.book') }}</th>
                    <th>{{ t('table.chapters') }}</th>
                    <th>{{ t('table.verses') }}</th>
                    <th>{{ t('table.reading_time') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="book in section.books" :key="book.index">
                    <td>
                      <NuxtLink :to="book.path">
                        {{ book.name }}
                      </NuxtLink>
                    </td>
                    <td>{{ book.chapters }}</td>
                    <td>{{ formatNumber(book.verses) }}</td>
                    <td>{{ book.readingTime }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>
        <content-app-callout
          v-if="group.testament === 'old'"
          :title="t('callout.title')"
          :description="t('callout.description')"
          :list="[t('callout.item_1'), t('callout.item_2'), t('callout.item_3')]"
          :button-text="t('callout.button')"
          :note="t('callout.note')"
          image-src="/screenshots/en/sc7-bible-progress.webp"
          :image-alt="t('callout.image_alt')"
        />
      </section>

      <h2>{{ t('dc_heading', { books: booksText(dcBooks.length) }) }}</h2>
      <p>{{ t('dc_intro') }}</p>
      <div class="mbl-box">
        <div class="mbl-table-wrap">
          <table class="mbl-table mbl-table--striped">
            <thead>
              <tr>
                <th>{{ t('table.book') }}</th>
                <th>{{ t('table.chapters') }}</th>
                <th>{{ t('table.verses') }}</th>
                <th>{{ t('table.reading_time') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="book in dcBooks" :key="book.index">
                <td>
                  <NuxtLink :to="book.path">
                    {{ book.name }}
                  </NuxtLink>
                </td>
                <td>{{ book.chapters }}</td>
                <td>{{ formatNumber(book.verses) }}</td>
                <td>{{ book.readingTime }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <h2>{{ t('paper_heading') }}</h2>
      <i18n-t scope="global" :keypath="scopedKey('paper_text')" tag="p">
        <template #link>
          <NuxtLink :to="localePath('resources-printable-bible-reading-tracker')">
            {{ t('paper_link') }}
          </NuxtLink>
        </template>
      </i18n-t>

      <p class="books-footnote">
        {{ t('footnote', { wpm: WORDS_PER_MINUTE }) }}
      </p>
    </article>
    <content-page-footer />
  </main>
</template>

<script setup lang="ts">
import { Bible } from '@mybiblelog/shared';
import ContentPageFooter from '~/components/content/PageFooter.vue';
import ContentAppCallout from '~/components/content/ContentAppCallout.vue';
import { getBookGuide } from '~/helpers/bible-book-content';
import {
  WORDS_PER_MINUTE,
  formatReadingTime,
  getBookReadingMinutes,
  getTotalWordCount,
} from '~/helpers/bible-reading-time';

definePageMeta({ contentPage: true });

const { t, locale, scopedKey } = useComponentI18n('pages/books-of-the-bible/index');
const localePath = useLocalePath();
const config = useRuntimeConfig();

// 'always' keeps the separator on 4-digit numbers (Spanish would otherwise print 1533, unlike the rest of the site)
const formatNumber = (n: number) => n.toLocaleString(locale.value, { useGrouping: 'always' });
const booksText = (n: number) => t('books_count', { n: formatNumber(n) }, n);
const chaptersText = (n: number) => t('chapters_count', { n: formatNumber(n) }, n);
const versesText = (n: number) => t('verses_count', { n: formatNumber(n) }, n);

const units = { hour: t('units.hour'), minute: t('units.minute'), separator: locale.value === 'ko' ? '' : ' ' };

const books = Bible.getBooks().map(book => ({
  index: book.bibleOrder,
  name: Bible.getBookName(book.bibleOrder, locale.value),
  path: localePath({ name: 'books-of-the-bible-book', params: { book: Bible.getBookSlug(book.bibleOrder) } }),
  chapters: book.chapterCount,
  verses: Bible.getBookVerseCount(book.bibleOrder),
  readingTime: formatReadingTime(getBookReadingMinutes(book.bibleOrder), units),
  section: getBookGuide(book.bibleOrder)!.section,
  newTestament: book.newTestament,
}));

const groupBySection = (list: typeof books) => {
  const sections: { name: string; books: typeof books }[] = [];
  for (const book of list) {
    const last = sections[sections.length - 1];
    if (last && last.name === book.section) {
      last.books.push(book);
    }
    else {
      sections.push({ name: book.section, books: [book] });
    }
  }
  return sections;
};

const groups = [
  { testament: 'old', label: t('testament_old'), books: books.filter(b => !b.newTestament) },
  { testament: 'new', label: t('testament_new'), books: books.filter(b => b.newTestament) },
].map(group => ({ ...group, sections: groupBySection(group.books) }));

const dcBooks = Bible.getBooksForCanon(true)
  .filter(book => book.deuterocanonical)
  .map(book => ({
    index: book.bibleOrder,
    name: Bible.getBookName(book.bibleOrder, locale.value),
    path: localePath({ name: 'books-of-the-bible-book', params: { book: Bible.getBookSlug(book.bibleOrder) } }),
    chapters: book.chapterCount,
    verses: Bible.getBookVerseCount(book.bibleOrder),
    readingTime: formatReadingTime(getBookReadingMinutes(book.bibleOrder), units),
  }));

const totalChapters = books.reduce((sum, b) => sum + b.chapters, 0);
const totalVerses = Bible.getTotalVerseCount();
const totalHours = Math.round(getTotalWordCount() / WORDS_PER_MINUTE / 60);

const siteUrl = config.public.siteUrl as string;
const localeSegment = locale.value === 'en' ? '' : `/${locale.value}`;
const seoTitle = t('seo.title');
const seoDescription = t('seo.description');

useContentSeo({
  path: '/books-of-the-bible',
  locale,
  seoTitle,
  seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  structuredData: [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: t('home'), item: `${siteUrl}${localeSegment || '/'}` },
        { '@type': 'ListItem', position: 2, name: t('list_name'), item: `${siteUrl}${localeSegment}/books-of-the-bible` },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: t('list_name'),
      numberOfItems: books.length,
      itemListElement: books.map(book => ({
        '@type': 'ListItem',
        position: book.index,
        name: book.name,
        url: `${siteUrl}${book.path}`,
      })),
    },
  ],
});
</script>

<style scoped>
.books-footnote {
  margin-top: var(--mbl-space-2xl);
  font-size: 0.85rem;
  color: var(--mbl-text-muted);
}
</style>
