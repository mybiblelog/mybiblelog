<template>
  <div class="book-name-grid">
    <section v-for="group in groups" :key="group.testament" class="book-name-grid__testament">
      <h3 class="book-name-grid__heading">
        {{ group.testament === 'old' ? t('old_testament') : t('new_testament') }}
      </h3>
      <div class="book-name-grid__flow">
        <template v-for="run in group.runs" :key="`${run.genre}-${run.books[0]?.value}`">
          <span
            v-if="!UNLABELLED.has(run.genre)"
            class="book-name-grid__label"
            :class="`genre-${run.genre}`"
          >{{ t(`genre.${run.genre}`) }}</span>
          <button
            v-for="book in run.books"
            :key="book.value"
            type="button"
            class="book-name-grid__book"
            :class="[`genre-${run.genre}`, { 'is-deuterocanonical': book.deuterocanonical, 'is-current': book.value === current }]"
            :data-testid="`passage-picker-book-${book.value}`"
            :aria-current="book.value === current ? 'true' : undefined"
            @click="emit('select', book.value)"
          >
            {{ book.label }}
          </button>
        </template>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { getBookGroups, type BookGenre } from '@mybiblelog/shared';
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

// One-book sections whose label would just repeat the book's name.
const UNLABELLED = new Set<BookGenre>(['acts', 'revelation']);

// A saved passage stays reachable even when the reader's settings hide its
// book (e.g. a deuterocanonical passage with that setting off).
const groups = computed(() => getBookGroups(
  locale.value,
  userSettingsStore.settings.includeDeuterocanonical,
  props.current ? [props.current] : [],
));
</script>

<i18n lang="json">
{
  "en": {
    "old_testament": "Old Testament",
    "new_testament": "New Testament",
    "genre": {
      "law": "Law",
      "history": "History",
      "poetry": "Poetry",
      "major_prophets": "Major prophets",
      "minor_prophets": "Minor prophets",
      "gospels": "Gospels",
      "acts": "Acts",
      "pauline_letters": "Paul’s letters",
      "general_letters": "General letters",
      "revelation": "Revelation"
    }
  },
  "de": {
    "old_testament": "Altes Testament",
    "new_testament": "Neues Testament",
    "genre": {
      "law": "Gesetz",
      "history": "Geschichte",
      "poetry": "Poesie",
      "major_prophets": "Große Propheten",
      "minor_prophets": "Kleine Propheten",
      "gospels": "Evangelien",
      "acts": "Apostelgeschichte",
      "pauline_letters": "Paulusbriefe",
      "general_letters": "Allgemeine Briefe",
      "revelation": "Offenbarung"
    }
  },
  "es": {
    "old_testament": "Antiguo Testamento",
    "new_testament": "Nuevo Testamento",
    "genre": {
      "law": "Ley",
      "history": "Historia",
      "poetry": "Poesía",
      "major_prophets": "Profetas mayores",
      "minor_prophets": "Profetas menores",
      "gospels": "Evangelios",
      "acts": "Hechos",
      "pauline_letters": "Cartas de Pablo",
      "general_letters": "Cartas generales",
      "revelation": "Apocalipsis"
    }
  },
  "fr": {
    "old_testament": "Ancien Testament",
    "new_testament": "Nouveau Testament",
    "genre": {
      "law": "Loi",
      "history": "Histoire",
      "poetry": "Poésie",
      "major_prophets": "Grands prophètes",
      "minor_prophets": "Petits prophètes",
      "gospels": "Évangiles",
      "acts": "Actes",
      "pauline_letters": "Lettres de Paul",
      "general_letters": "Lettres générales",
      "revelation": "Apocalypse"
    }
  },
  "ko": {
    "old_testament": "구약",
    "new_testament": "신약",
    "genre": {
      "law": "율법서",
      "history": "역사서",
      "poetry": "시가서",
      "major_prophets": "대선지서",
      "minor_prophets": "소선지서",
      "gospels": "복음서",
      "acts": "사도행전",
      "pauline_letters": "바울 서신",
      "general_letters": "일반 서신",
      "revelation": "요한계시록"
    }
  },
  "pt": {
    "old_testament": "Antigo Testamento",
    "new_testament": "Novo Testamento",
    "genre": {
      "law": "Lei",
      "history": "História",
      "poetry": "Poesia",
      "major_prophets": "Profetas maiores",
      "minor_prophets": "Profetas menores",
      "gospels": "Evangelhos",
      "acts": "Atos",
      "pauline_letters": "Cartas de Paulo",
      "general_letters": "Cartas gerais",
      "revelation": "Apocalipse"
    }
  },
  "uk": {
    "old_testament": "Старий Завіт",
    "new_testament": "Новий Завіт",
    "genre": {
      "law": "Закон",
      "history": "Історичні книги",
      "poetry": "Поетичні книги",
      "major_prophets": "Великі пророки",
      "minor_prophets": "Малі пророки",
      "gospels": "Євангелія",
      "acts": "Дії",
      "pauline_letters": "Послання Павла",
      "general_letters": "Соборні послання",
      "revelation": "Об’явлення"
    }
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

.book-name-grid__flow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--mbl-space-2xs);
}

.genre-law { --genre-hue: var(--mbl-genre-hue-law); }
.genre-history { --genre-hue: var(--mbl-genre-hue-history); }
.genre-poetry { --genre-hue: var(--mbl-genre-hue-poetry); }
.genre-major_prophets { --genre-hue: var(--mbl-genre-hue-major-prophets); }
.genre-minor_prophets { --genre-hue: var(--mbl-genre-hue-minor-prophets); }
.genre-gospels { --genre-hue: var(--mbl-genre-hue-gospels); }
.genre-acts { --genre-hue: var(--mbl-genre-hue-acts); }
.genre-pauline_letters { --genre-hue: var(--mbl-genre-hue-pauline-letters); }
.genre-general_letters { --genre-hue: var(--mbl-genre-hue-general-letters); }
.genre-revelation { --genre-hue: var(--mbl-genre-hue-revelation); }

.book-name-grid__label {
  padding: 0 var(--mbl-space-3xs) 0 var(--mbl-space-2xs);
  font-size: 0.625rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
  color: hsl(var(--genre-hue) var(--mbl-genre-label));
}

.book-name-grid__book {
  min-height: 2.25rem;
  padding: 0 0.6em;
  border: 0;
  border-radius: var(--mbl-radius-lg);
  background: hsl(var(--genre-hue) var(--mbl-genre-tile-bg));
  color: hsl(var(--genre-hue) var(--mbl-genre-tile-fg));
  font: inherit;
  font-size: 0.875rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.book-name-grid__book:hover {
  filter: brightness(0.95);
}

.book-name-grid__book:active {
  filter: brightness(0.9);
}

.book-name-grid__book:focus-visible {
  outline: none;
  box-shadow: var(--mbl-focus-ring);
}

.book-name-grid__book.is-deuterocanonical {
  background-image: repeating-linear-gradient(
    135deg,
    transparent 0 6px,
    hsl(var(--genre-hue) var(--mbl-genre-stripe)) 6px 8px
  );
}

.book-name-grid__book.is-current {
  outline: 2.5px solid var(--mbl-range-end-bg);
  outline-offset: 1px;
}
</style>
