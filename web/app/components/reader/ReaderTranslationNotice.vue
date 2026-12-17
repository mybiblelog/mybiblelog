<template>
  <p class="reader-translation-notice mbl-text-small" data-testid="reader-translation-notice">
    <template v-if="translation.isSubstitute">
      {{ t('substitute', { version: requestedVersionName, name: translation.name }) }}
    </template>
    <template v-else>
      {{ translation.name }}
    </template>
    <a
      v-if="readingUrl"
      class="reader-translation-notice__link"
      :href="readingUrl"
      target="_blank"
      rel="noopener noreferrer"
    >{{ t('open_in_app', { app: appName }) }}</a>
  </p>
</template>

<script setup lang="ts">
import { bibleAppNames, bibleVersionNames, isBibleVersionKey, type PassageTranslation } from '@mybiblelog/shared';
import { useUserSettingsStore } from '~/stores/user-settings';

const props = defineProps<{
  translation: PassageTranslation;
  /** The chapter "Open in <app>" links to; omitted, there is no link. */
  bookIndex?: number;
  chapterIndex?: number;
}>();

const { t } = useI18n();
const userSettingsStore = useUserSettingsStore();

const requestedVersionName = computed(() => {
  const key = props.translation.requestedVersion;
  return isBibleVersionKey(key) ? bibleVersionNames[key] : key;
});

const appName = computed(() => bibleAppNames[userSettingsStore.settings.preferredBibleApp] ?? '');

const readingUrl = computed(() => {
  if (props.bookIndex === undefined || props.chapterIndex === undefined) { return ''; }
  return userSettingsStore.getReadingUrl(props.bookIndex, props.chapterIndex);
});
</script>

<style scoped>
.reader-translation-notice {
  margin: 0;
  color: var(--mbl-text-muted);
}

.reader-translation-notice__link {
  margin-left: var(--mbl-space-2xs);
  font-weight: 600;
  white-space: nowrap;
}
</style>

<i18n lang="json">
{
  "en": {
    "substitute": "Your {version} isn't available to read here. Showing the {name}.",
    "open_in_app": "Open in {app}"
  },
  "de": {
    "substitute": "Deine {version} kann hier nicht gelesen werden. Angezeigt wird: {name}.",
    "open_in_app": "In {app} öffnen"
  },
  "es": {
    "substitute": "Tu {version} no está disponible para leer aquí. Se muestra: {name}.",
    "open_in_app": "Abrir en {app}"
  },
  "fr": {
    "substitute": "Votre {version} n'est pas disponible ici. Affichage : {name}.",
    "open_in_app": "Ouvrir dans {app}"
  },
  "ko": {
    "substitute": "{version}은(는) 여기에서 읽을 수 없습니다. {name}(으)로 표시합니다.",
    "open_in_app": "{app}에서 열기"
  },
  "pt": {
    "substitute": "Sua {version} não está disponível para leitura aqui. Mostrando: {name}.",
    "open_in_app": "Abrir em {app}"
  },
  "uk": {
    "substitute": "Ваш переклад {version} тут недоступний. Показано: {name}.",
    "open_in_app": "Відкрити в {app}"
  }
}
</i18n>
