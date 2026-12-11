<template>
  <div class="book-name-grid">
    <!-- While typing, matches can come from both testaments, so the tabs give way to headings. -->
    <div v-if="!filtering" class="book-name-grid__tabs" role="tablist">
      <button
        v-for="group in groups"
        :id="`book-name-grid-tab-${group.testament}`"
        :key="group.testament"
        type="button"
        role="tab"
        class="book-name-grid__tab"
        :class="{ 'is-selected': group.testament === testament }"
        :aria-selected="group.testament === testament"
        :aria-controls="`book-name-grid-panel-${group.testament}`"
        :data-testid="`passage-picker-testament-${group.testament}`"
        @click="testament = group.testament"
      >
        {{ testamentName(group.testament) }}
      </button>
    </div>
    <p v-if="!groups.length" class="book-name-grid__empty" data-testid="passage-picker-no-book">
      {{ t('no_book_match') }}
    </p>
    <!-- v-show keeps every book in the DOM, so a hidden testament's buttons stay findable. -->
    <section
      v-for="group in groups"
      v-show="filtering || group.testament === testament"
      :id="filtering ? undefined : `book-name-grid-panel-${group.testament}`"
      :key="group.testament"
      :role="filtering ? undefined : 'tabpanel'"
      :aria-labelledby="filtering ? undefined : `book-name-grid-tab-${group.testament}`"
      class="book-name-grid__testament"
    >
      <h3 v-if="filtering" class="book-name-grid__heading">
        {{ testamentName(group.testament) }}
      </h3>
      <div class="book-name-grid__flow">
        <button
          v-for="book in group.books"
          :key="book.value"
          type="button"
          class="book-name-grid__book"
          :class="{ 'is-deuterocanonical': book.deuterocanonical, 'is-current': book.value === current }"
          :data-testid="`passage-picker-book-${book.value}`"
          :aria-current="book.value === current ? 'true' : undefined"
          @click="emit('select', book.value)"
        >
          {{ book.label }}
        </button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { getBookGroups } from '@mybiblelog/shared';
import { useUserSettingsStore } from '~/stores/user-settings';

const props = withDefaults(defineProps<{
  /** Book to outline, e.g. the book of the passage being edited. */
  current?: number;
  /** Typed text: only books whose name it could be the start of are listed. */
  filter?: string;
}>(), {
  current: 0,
  filter: '',
});

const emit = defineEmits<{ select: [book: number] }>();

const { t, locale } = useI18n();
const userSettingsStore = useUserSettingsStore();

const normalize = (text: string) => text
  .normalize('NFD')
  .replace(/\p{M}/gu, '')
  .toLowerCase()
  .replace(/\s+/g, ' ')
  .trim();

// A book matches when the query could be the start of its name, the start of
// any word in it ("jo" → Joshua, 1 John), or already holds the whole name
// followed by a reference ("John 3:16" → John).
const matches = (label: string, query: string) => {
  const name = normalize(label);
  return name.startsWith(query)
    || name.split(' ').some(word => word.startsWith(query))
    || query.startsWith(`${name} `);
};

// A saved passage stays reachable even when the reader's settings hide its
// book (e.g. a deuterocanonical passage with that setting off).
const query = computed(() => normalize(props.filter));
const filtering = computed(() => query.value !== '');

const groups = computed(() => {
  const q = query.value;
  return getBookGroups(
    locale.value,
    userSettingsStore.settings.includeDeuterocanonical,
    props.current ? [props.current] : [],
  )
    .map(group => ({
      testament: group.testament,
      books: group.runs.flatMap(run => run.books).filter(book => !q || matches(book.label, q)),
    }))
    // Both tab panels always exist; only a filtered testament with no matches drops out.
    .filter(group => !q || group.books.length);
});

const testamentName = (testament: string) => (testament === 'old' ? t('old_testament') : t('new_testament'));

// Open on the testament of the passage being edited, if any.
const testament = ref<'old' | 'new'>(
  groups.value.find(group => group.books.some(book => book.value === props.current))?.testament ?? 'old',
);
</script>

<i18n lang="json">
{
  "en": {
    "old_testament": "Old Testament",
    "new_testament": "New Testament",
    "no_book_match": "No matching book"
  },
  "de": {
    "old_testament": "Altes Testament",
    "new_testament": "Neues Testament",
    "no_book_match": "Kein passendes Buch"
  },
  "es": {
    "old_testament": "Antiguo Testamento",
    "new_testament": "Nuevo Testamento",
    "no_book_match": "Ningún libro coincide"
  },
  "fr": {
    "old_testament": "Ancien Testament",
    "new_testament": "Nouveau Testament",
    "no_book_match": "Aucun livre correspondant"
  },
  "ko": {
    "old_testament": "구약",
    "new_testament": "신약",
    "no_book_match": "일치하는 책이 없습니다"
  },
  "pt": {
    "old_testament": "Antigo Testamento",
    "new_testament": "Novo Testamento",
    "no_book_match": "Nenhum livro corresponde"
  },
  "uk": {
    "old_testament": "Старий Завіт",
    "new_testament": "Новий Завіт",
    "no_book_match": "Немає відповідної книги"
  }
}
</i18n>

<style scoped>
.book-name-grid__testament + .book-name-grid__testament {
  margin-top: var(--mbl-space-md);
}

.book-name-grid__tabs {
  display: flex;
  gap: var(--mbl-space-3xs);
  margin-bottom: var(--mbl-space-sm);
  padding: var(--mbl-space-3xs);
  border-radius: var(--mbl-radius-pill);
  background: var(--mbl-bg-muted);
}

.book-name-grid__tab {
  flex: 1;
  padding: 0.45em 0.85em;
  border: 0;
  border-radius: var(--mbl-radius-pill);
  background: none;
  color: var(--mbl-text-muted);
  font: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.book-name-grid__tab:hover {
  color: var(--mbl-text-strong);
}

.book-name-grid__tab.is-selected {
  background: var(--mbl-segment-selected-bg);
  color: var(--mbl-text-strong);
  box-shadow: var(--mbl-shadow-1);
}

.book-name-grid__tab:focus-visible {
  outline: none;
  box-shadow: var(--mbl-focus-ring);
}

.book-name-grid__empty {
  margin: 0 var(--mbl-space-3xs);
  font-size: 0.875rem;
  color: var(--mbl-text-muted);
}

.book-name-grid__heading {
  margin: 0 0 var(--mbl-space-xs);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--mbl-text-muted);
}

.book-name-grid__flow {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--mbl-border);
}

.book-name-grid__book {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 2.75rem;
  padding: 0 var(--mbl-space-sm);
  border: 0;
  border-bottom: 1px solid var(--mbl-border);
  background: none;
  color: var(--mbl-text-strong);
  font: inherit;
  font-size: 0.9375rem;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
}

.book-name-grid__book:hover {
  background: var(--mbl-bg-hover-light);
}

.book-name-grid__book:focus-visible {
  outline: none;
  box-shadow: var(--mbl-focus-ring);
}

.book-name-grid__book.is-deuterocanonical {
  background-image: repeating-linear-gradient(
    135deg,
    transparent 0 6px,
    var(--mbl-border-soft) 6px 8px
  );
}

.book-name-grid__book.is-current {
  border-left: 3px solid var(--mbl-range-end-bg);
  background: var(--mbl-range-bg);
  font-weight: 600;
}
</style>
