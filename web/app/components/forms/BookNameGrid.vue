<template>
  <div class="book-name-grid">
    <div class="book-name-grid__tabs" role="tablist">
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
        {{ group.testament === 'old' ? t('old_testament') : t('new_testament') }}
      </button>
    </div>
    <!-- v-show keeps every book in the DOM, so a hidden testament's buttons stay findable. -->
    <section
      v-for="group in groups"
      v-show="group.testament === testament"
      :id="`book-name-grid-panel-${group.testament}`"
      :key="group.testament"
      role="tabpanel"
      :aria-labelledby="`book-name-grid-tab-${group.testament}`"
      class="book-name-grid__testament"
    >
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
}>(), {
  current: 0,
});

const emit = defineEmits<{ select: [book: number] }>();

const { t, locale } = useI18n();
const userSettingsStore = useUserSettingsStore();

// A saved passage stays reachable even when the reader's settings hide its
// book (e.g. a deuterocanonical passage with that setting off).
const groups = computed(() => getBookGroups(
  locale.value,
  userSettingsStore.settings.includeDeuterocanonical,
  props.current ? [props.current] : [],
).map(group => ({
  testament: group.testament,
  books: group.runs.flatMap(run => run.books),
})));

// Open on the testament of the passage being edited, if any.
const testament = ref<'old' | 'new'>(
  groups.value.find(group => group.books.some(book => book.value === props.current))?.testament ?? 'old',
);
</script>

<i18n lang="json">
{
  "en": {
    "old_testament": "Old Testament",
    "new_testament": "New Testament"
  },
  "de": {
    "old_testament": "Altes Testament",
    "new_testament": "Neues Testament"
  },
  "es": {
    "old_testament": "Antiguo Testamento",
    "new_testament": "Nuevo Testamento"
  },
  "fr": {
    "old_testament": "Ancien Testament",
    "new_testament": "Nouveau Testament"
  },
  "ko": {
    "old_testament": "구약",
    "new_testament": "신약"
  },
  "pt": {
    "old_testament": "Antigo Testamento",
    "new_testament": "Novo Testamento"
  },
  "uk": {
    "old_testament": "Старий Завіт",
    "new_testament": "Новий Завіт"
  }
}
</i18n>

<style scoped>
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
  background: var(--mbl-bg);
  color: var(--mbl-text-strong);
  box-shadow: var(--mbl-shadow-1);
}

.book-name-grid__tab:focus-visible {
  outline: none;
  box-shadow: var(--mbl-focus-ring);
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
