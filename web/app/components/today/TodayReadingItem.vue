<template>
  <div
    class="today-item"
    :class="{ 'today-item--read': item.read }"
    data-testid="today-reading-item"
    :data-read="item.read"
    :data-start-verse-id="item.startVerseId"
    :data-end-verse-id="item.endVerseId"
  >
    <button
      v-if="checkable"
      type="button"
      class="today-item__mark"
      :class="{ 'today-item__mark--read': item.read }"
      :disabled="item.read || busy"
      :aria-label="item.read ? t('read', { passage }) : t('mark_read', { passage })"
      data-testid="today-reading-item-mark"
      @click="$emit('log')"
    >
      <checkmark-icon v-if="item.read" width="14px" height="14px" stroke="currentColor" />
    </button>
    <div class="today-item__body">
      <div v-if="context" class="today-item__context">
        {{ context }}
      </div>
      <div class="today-item__passage" data-testid="log-entry-passage">
        {{ passage }}
      </div>
      <div class="today-item__count">
        {{ countLabel }}
      </div>
    </div>
    <action-menu :actions="actions" />
  </div>
</template>

<script setup lang="ts">
import { Bible, type TodayItem } from '@mybiblelog/shared';
import ActionMenu from '~/components/ui/ActionMenu.vue';
import CheckmarkIcon from '~/components/svg/CheckmarkIcon.vue';

const props = withDefaults(defineProps<{
  item: TodayItem;
  /** Goal and plan items get a mark that logs them in one tap; tracker suggestions don't. */
  checkable?: boolean;
  busy?: boolean;
  context?: string;
  actions?: Array<{ label: string; callback: () => void }>;
}>(), {
  checkable: false,
  busy: false,
  context: '',
  actions: () => [],
});

defineEmits<{ log: [] }>();

const { t, locale } = useI18n();

const passage = computed(() => Bible.displayVerseRange(props.item.startVerseId, props.item.endVerseId, locale.value));

const countLabel = computed(() => {
  const { totalVerses, versesRead, newVerseCount, read } = props.item;
  if (newVerseCount !== undefined) {
    return newVerseCount === totalVerses
      ? t('verses_all_new', { count: totalVerses }, totalVerses)
      : t('verses_some_new', { count: totalVerses, new: newVerseCount }, totalVerses);
  }
  if (!read && versesRead > 0) {
    return t('verses_partly_read', { count: totalVerses, read: versesRead }, totalVerses);
  }
  return t('verses', { count: totalVerses }, totalVerses);
});
</script>

<style scoped>
.today-item {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-sm);
  padding: var(--mbl-space-sm) var(--mbl-space-md);
  border-top: 1px solid var(--mbl-border-soft);
}

.today-item:first-child {
  border-top: 0;
}

.today-item__mark {
  display: grid;
  flex: none;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 2px solid var(--mbl-border-strong);
  border-radius: var(--mbl-radius-circle);
  background: transparent;
  color: var(--mbl-on-accent);
  cursor: pointer;
}

.today-item__mark:hover:not(:disabled) {
  border-color: var(--mbl-link);
}

.today-item__mark:focus-visible {
  outline: 2px solid var(--mbl-link);
  outline-offset: 2px;
}

.today-item__mark--read {
  border-color: var(--mbl-success);
  background: var(--mbl-success);
  cursor: default;
}

.today-item__body {
  flex: 1;
  min-width: 0;
}

.today-item__context {
  color: var(--mbl-link-muted);
  font-size: 0.8em;
}

.today-item__passage {
  font-weight: bold;
}

.today-item--read .today-item__passage {
  color: var(--mbl-text-muted);
  text-decoration: line-through;
  text-decoration-color: var(--mbl-border-strong);
}

.today-item__count {
  color: var(--mbl-text-muted);
  font-size: 0.8em;
}
</style>

<i18n lang="json">
{
  "en": {
    "verses": "{count} verse | {count} verses",
    "verses_all_new": "{count} verse (new) | {count} verses (all new)",
    "verses_some_new": "{count} verse ({new} new) | {count} verses ({new} new)",
    "verses_partly_read": "{read} of {count} verse read | {read} of {count} verses read",
    "mark_read": "Log {passage} as read today",
    "read": "{passage} is read"
  },
  "de": {
    "verses": "{count} Vers | {count} Verse",
    "verses_all_new": "{count} Vers (neu) | {count} Verse (alle neu)",
    "verses_some_new": "{count} Vers ({new} neu) | {count} Verse ({new} neu)",
    "verses_partly_read": "{read} von {count} Vers gelesen | {read} von {count} Versen gelesen",
    "mark_read": "{passage} als heute gelesen eintragen",
    "read": "{passage} ist gelesen"
  },
  "es": {
    "verses": "{count} versículo | {count} versículos",
    "verses_all_new": "{count} versículo (nuevo) | {count} versículos (todos nuevos)",
    "verses_some_new": "{count} versículo ({new} nuevos) | {count} versículos ({new} nuevos)",
    "verses_partly_read": "{read} de {count} versículo leído | {read} de {count} versículos leídos",
    "mark_read": "Registrar {passage} como leído hoy",
    "read": "{passage} está leído"
  },
  "fr": {
    "verses": "{count} verset | {count} versets",
    "verses_all_new": "{count} verset (nouveau) | {count} versets (tous nouveaux)",
    "verses_some_new": "{count} verset ({new} nouveaux) | {count} versets ({new} nouveaux)",
    "verses_partly_read": "{read} verset lu sur {count} | {read} versets lus sur {count}",
    "mark_read": "Noter {passage} comme lu aujourd'hui",
    "read": "{passage} est lu"
  },
  "ko": {
    "verses": "{count}절",
    "verses_all_new": "{count}절 (모두 새 분량)",
    "verses_some_new": "{count}절 (새 분량 {new}절)",
    "verses_partly_read": "{count}절 중 {read}절 읽음",
    "mark_read": "{passage}을(를) 오늘 읽은 것으로 기록",
    "read": "{passage} 읽음"
  },
  "pt": {
    "verses": "{count} versículo | {count} versículos",
    "verses_all_new": "{count} versículo (novo) | {count} versículos (todos novos)",
    "verses_some_new": "{count} versículo ({new} novos) | {count} versículos ({new} novos)",
    "verses_partly_read": "{read} de {count} versículo lido | {read} de {count} versículos lidos",
    "mark_read": "Registrar {passage} como lido hoje",
    "read": "{passage} está lido"
  },
  "uk": {
    "verses": "{count} вірш | {count} вірші | {count} віршів",
    "verses_all_new": "{count} вірш (новий) | {count} вірші (усі нові) | {count} віршів (усі нові)",
    "verses_some_new": "{count} вірш ({new} нових) | {count} вірші ({new} нових) | {count} віршів ({new} нових)",
    "verses_partly_read": "Прочитано {read} з {count} вірша | Прочитано {read} з {count} віршів | Прочитано {read} з {count} віршів",
    "mark_read": "Записати {passage} як прочитане сьогодні",
    "read": "{passage} прочитано"
  }
}
</i18n>
