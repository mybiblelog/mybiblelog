<template>
  <div class="log-entry mbl-card mbl-card--list-item" data-testid="log-entry">
    <div v-if="message && passage" class="log-entry-header">
      <div class="log-entry-header-message">
        {{ message }}
      </div>
    </div>
    <div class="log-entry-body">
      <div>
        <template v-if="passage">
          <div class="passage" data-testid="log-entry-passage">
            {{ displayVerseRange(passage.startVerseId, passage.endVerseId) }}
          </div>
          <div class="verse-count" data-testid="log-entry-verse-count">
            {{ displayVerseCountMessage(passage) }}
          </div>
        </template>
        <template v-else>
          <div v-if="message" class="log-entry-body-message">
            {{ message }}
          </div>
        </template>
      </div>
      <div class="button-controls">
        <button
          v-if="primaryAction"
          type="button"
          class="mbl-button mbl-button--sm log-entry__primary-action"
          data-testid="log-entry-primary-action"
          :aria-label="primaryAction.ariaLabel"
          @click="primaryAction.callback()"
        >
          {{ primaryAction.label }}
        </button>
        <action-menu :actions="actions" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Bible } from '@mybiblelog/shared';
import ActionMenu from '~/components/ui/ActionMenu.vue';

type Action = { label: string; callback?: () => void };
type PrimaryAction = { label: string; ariaLabel?: string; callback: () => void };
type Passage = { startVerseId: number; endVerseId: number; newVerseCount?: number };

withDefaults(defineProps<{
  message?: string;
  passage?: Passage | null;
  actions?: Action[];
  /** A one-tap action shown as a button beside the overflow menu. */
  primaryAction?: PrimaryAction | null;
}>(), {
  message: '',
  passage: null,
  actions: () => [],
  primaryAction: null,
});

const { locale, t } = useI18n();

const displayVerseRange = (startVerseId: number, endVerseId: number) => {
  return Bible.displayVerseRange(startVerseId, endVerseId, locale.value);
};

const displayVerseCountMessage = (passage: Passage) => {
  const { startVerseId, endVerseId, newVerseCount } = passage;
  const count = Bible.countRangeVerses(startVerseId, endVerseId);
  const versePlural = t('verse', count);
  if (!newVerseCount) {
    return `${count} ${versePlural}`;
  }
  const newPlural = t('new', newVerseCount);
  const allPlural = t('all', newVerseCount);
  const newQuantity = newVerseCount === count ? allPlural : newVerseCount;
  return `${count} ${versePlural} - ${newQuantity} ${newPlural}`;
};
</script>

<style>
.log-entry {
  display: flex;
  flex-direction: column;
  margin: var(--mbl-space-xs) 0;
}

.log-entry .log-entry-header-message {
  border-top-left-radius: var(--mbl-radius-sm);
  border-top-right-radius: var(--mbl-radius-sm);
  color: var(--mbl-link-muted);
  font-size: 0.8em;
  letter-spacing: 0.05cap;
}

.log-entry .log-entry-body {
  display: flex;
  justify-content: space-between;
}

.log-entry .passage {
  font-weight: bold;
}

.log-entry .verse-count {
  font-size: 0.8em;
}

.log-entry .button-controls {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-2xs);
  justify-content: flex-end;
}
</style>

<i18n lang="json">
{
  "en": {
    "verse": "verse | verses",
    "all": "all | all",
    "new": "new | new"
  },
  "de": {
    "verse": "Vers | Verse",
    "all": "alle | alle",
    "new": "neu | neu"
  },
  "es": {
    "verse": "versículo | versículos",
    "all": "todo | todos",
    "new": "nuevo | nuevos"
  },
  "fr": {
    "verse": "verset | versets",
    "all": "tout | tout",
    "new": "nouveau | nouveau"
  },
  "ko": {
    "verse": "절 | 절",
    "all": "전부 | 전부",
    "new": "새 분량 | 새 분량"
  },
  "pt": {
    "verse": "versículo | versículos",
    "all": "todas | todas",
    "new": "novos | novos"
  },
  "uk": {
    "verse": "верс | віршів",
    "all": "всі | всі",
    "new": "новий | нові"
  }
}
</i18n>
