<template>
  <main>
    <div class="content-column no-print">
      <section>
        <header class="page-header">
          <h1 class="mbl-title">
            {{ t('meta.title') }}
          </h1>
          <div class="mbl-button-group mbl-button-group--start">
            <button class="mbl-button mbl-button--primary" type="button" @click="print">
              {{ t('print') }}
            </button>
          </div>
        </header>
        <div class="mbl-box tracker-options">
          <label class="mbl-checkbox">
            <input
              v-model="includeDeuterocanonical"
              type="checkbox"
              data-testid="printable-tracker-include-dc"
              :disabled="!mounted"
            > {{ tb('include_deuterocanonical') }}
          </label>
        </div>
        <div class="mbl-content">
          <p>{{ t('content.this_is') }}</p>
          <p>{{ t('content.printer_friendly') }}</p>
          <i18n-trans :t="t" i18n-key="content.download_directly" tag="p">
            <template #link>
              <a :href="t('content.download_pdf_href')" target="_blank" rel="noopener">{{ t('content.download_pdf_text') }}</a>
            </template>
          </i18n-trans>
          <h2>{{ t('content.chapters_in_the_bible') }}</h2>
          <p>{{ t('content.there_are_66_books') }}</p>
          <p>{{ t('content.dc_note', { books: dcBooks.length, chapters: formatNumber(dcChapterCount) }) }}</p>
          <h2>{{ t('content.track_your_progress_online') }}</h2>
          <i18n-trans :t="t" i18n-key="content.if_you_would_like" tag="p">
            <template #appLink>
              <a :href="t('content.app_href')">My Bible Log</a>
            </template>
          </i18n-trans>
        </div>
      </section>
    </div>
    <div class="mbl-container">
      <div class="book-grid">
        <div v-for="book in books" :key="book.bibleOrder" class="book-box">
          <div class="chapter-checkboxes">
            <span class="book-title">{{ book.locales[locale]?.name || book.locales['en']?.name }}</span>
            <div
              v-for="chapter in book.chapterCount"
              :key="chapter"
              class="chapter-checkbox-container"
            >
              <div class="chapter-checkbox" />
              <span> {{ chapter }}</span>
            </div>
          </div>
        </div>
        <div class="attribution">
          <p>{{ t('site_title') }}</p>
          <p>{{ t('site_description') }}</p>
          <p>{{ siteUrl }}</p>
        </div>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
import { Bible } from '@mybiblelog/shared';
import { useUserSettingsStore } from '~/stores/user-settings';

const { locale, t } = useTranslation('content', { keyPrefix: 'resourcesPrintableBibleReadingTrackerPage' });
const { t: tb } = useTranslation('bible');
const config = useRuntimeConfig();
const userSettingsStore = useUserSettingsStore();

const siteUrl = config.public.siteUrl as string;

const includeDeuterocanonical = ref(userSettingsStore.settings.includeDeuterocanonical);
watch(() => userSettingsStore.settings.includeDeuterocanonical, (value) => {
  includeDeuterocanonical.value = value;
});
const books = computed(() => Bible.getBooksForCanon(includeDeuterocanonical.value));

const dcBooks = Bible.getAllBooks().filter(book => book.deuterocanonical);
const dcChapterCount = dcBooks.reduce((sum, book) => sum + book.chapterCount, 0);
const formatNumber = (n: number) => n.toLocaleString(locale.value);

const mounted = ref(false);
onMounted(() => {
  mounted.value = true;
});

function print() {
  window.print();
}

useContentSeo({
  path: '/resources/printable-bible-reading-tracker',
  locale,
  seoTitle: t('meta.title'),
  seoDescription: t('meta.description'),
  ogTitle: t('meta.title'),
  ogDescription: t('meta.description'),
});
</script>

<style>
.tracker-options {
  margin-bottom: var(--mbl-space-lg);
}

@media print {
  body.has-site-nav-fixed { padding-top: 0; }
  .container { max-width: 100%; margin: 0; padding: 0; }
  .chapter-checkboxes { break-inside: avoid; }
}

.book-grid {
  columns: 12rem 4;
  column-gap: var(--mbl-space-3xs);
}

.book-box {
  border: 1px solid var(--mbl-text-stronger);
  /* stylelint-disable-next-line declaration-property-value-allowed-list -- collapses adjacent 1px borders */
  margin-bottom: -1px;
  line-height: 1;
}

.book-title {
  font-weight: bold;
  font-size: 0.8rem;
  white-space: nowrap;
  padding-right: var(--mbl-space-2xs);
}

.chapter-checkboxes {
  display: inline-flex;
  flex-wrap: wrap;
  line-height: 0.5rem;
}

.chapter-checkbox-container {
  display: inline-flex;
  align-items: center;
  margin: 0 var(--mbl-space-3xs);
  font-size: 0.8rem;
}

.chapter-checkbox {
  display: inline-block;
  width: 0.6rem;
  height: 0.6rem;
  border: 1px solid var(--mbl-text-stronger);
  margin: var(--mbl-space-3xs);
  text-align: center;
}

.attribution {
  padding: var(--mbl-space-xs);
  text-align: right;
}

.attribution p {
  margin: 0;
  font-size: 0.8rem;
}
</style>
