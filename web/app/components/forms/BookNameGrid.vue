<template>
  <div class="book-name-grid">
    <section v-for="group in groups" :key="group.testament" class="book-name-grid__testament">
      <h3 class="book-name-grid__heading">
        {{ group.testament === 'old' ? t('old_testament') : t('new_testament') }}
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
.book-name-grid__testament + .book-name-grid__testament {
  margin-top: var(--mbl-space-md);
}

.book-name-grid__heading {
  margin: 0 0 var(--mbl-space-xs);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--mbl-text-muted);
}

/* Two columns read down, then across, so Bible order stays easy to follow. */
.book-name-grid__flow {
  column-count: 2;
  column-gap: var(--mbl-space-md);
}

.book-name-grid__book {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 2.5rem;
  break-inside: avoid;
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
