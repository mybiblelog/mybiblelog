<template>
  <app-modal
    :open="previewStore.open"
    :title="t('title')"
    @close="previewStore.closeModal()"
  >
    <template #content>
      <div v-if="note" class="passage-preview" data-testid="passage-preview">
        <p class="passage-preview__note">
          {{ note.content }}
        </p>
        <reader-translation-notice
          v-if="translation"
          class="passage-preview__notice"
          :translation="translation"
        />

        <section
          v-for="(item, index) in passages"
          :key="`${item.range.startVerseId}-${item.range.endVerseId}`"
          class="passage-preview__passage"
          data-testid="passage-preview-passage"
        >
          <h3
            class="passage-preview__ref"
            :class="{ 'passage-preview__ref--active': index === previewStore.activePassageIndex }"
          >
            {{ item.label }}
          </h3>
          <div v-if="item.status === 'loading'" class="passage-preview__loading">
            <div class="passage-preview__loading-line" />
            <div class="passage-preview__loading-line" />
          </div>
          <p v-else-if="item.status === 'error'" class="mbl-text-muted">
            {{ t('load_failed') }}
          </p>
          <chapter-text v-else :sections="item.sections" show-chapter-breaks />
          <div class="passage-preview__actions">
            <span v-if="item.logged" class="passage-preview__logged">✓ {{ t('logged') }}</span>
            <button
              v-else
              type="button"
              class="mbl-button mbl-button--sm mbl-button--text"
              :disabled="item.logging"
              data-testid="passage-preview-mark-read"
              @click="markRead(item)"
            >
              {{ t('mark_read') }}
            </button>
            <nuxt-link
              class="passage-preview__open"
              :to="readerPath(item.range)"
              @click="previewStore.closeModal()"
            >
              {{ t('open_in_reader') }} ›
            </nuxt-link>
          </div>
        </section>
      </div>
    </template>
  </app-modal>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import {
  Bible,
  fetchWholePassage,
  groupPassageBlocks,
  type NotePassage,
  type PassageTranslation,
  type ReaderSection,
} from '@mybiblelog/shared';
import AppModal from '~/components/popups/AppModal.vue';
import ChapterText from '~/components/reader/ChapterText.vue';
import ReaderTranslationNotice from '~/components/reader/ReaderTranslationNotice.vue';
import { useLogEntriesStore } from '~/stores/log-entries';
import { usePassagePreviewStore } from '~/stores/passage-preview';
import { useToastStore } from '~/stores/toast';
import { useUserSettingsStore } from '~/stores/user-settings';

type PreviewPassage = {
  range: NotePassage;
  label: string;
  status: 'loading' | 'ready' | 'error';
  sections: ReaderSection[];
  translation: PassageTranslation | null;
  logging: boolean;
  logged: boolean;
};

const { t, locale } = useI18n();
const localePath = useLocalePath();
const http = useHttp();
const previewStore = usePassagePreviewStore();
const userSettingsStore = useUserSettingsStore();
const logEntriesStore = useLogEntriesStore();
const toastStore = useToastStore();

const note = computed(() => previewStore.note);
const passages = ref<PreviewPassage[]>([]);
const translation = computed(() => passages.value.find(p => p.translation)?.translation ?? null);

function readerPath(range: NotePassage) {
  const { book, chapter } = Bible.parseVerseId(range.startVerseId);
  return localePath({ name: 'read-book-chapter', params: { book, chapter } });
}

// Guards against a slow response for a note the reader already closed.
let loadId = 0;

async function loadPassages() {
  const id = ++loadId;
  const current = note.value;
  if (!previewStore.open || !current) {
    passages.value = [];
    return;
  }
  passages.value = current.passages.map(range => ({
    range,
    label: Bible.displayVerseRange(range.startVerseId, range.endVerseId, locale.value),
    status: 'loading',
    sections: [],
    translation: null,
    logging: false,
    logged: false,
  }));
  const bibleVersion = userSettingsStore.settings.preferredBibleVersion;
  await Promise.all(passages.value.map(async (item, index) => {
    try {
      const { blocks, translation } = await fetchWholePassage(http, { ...item.range, bibleVersion });
      if (id !== loadId) { return; }
      passages.value[index] = { ...passages.value[index]!, status: 'ready', sections: groupPassageBlocks(blocks), translation };
    }
    catch {
      if (id !== loadId) { return; }
      passages.value[index] = { ...passages.value[index]!, status: 'error' };
    }
  }));
}

watch(() => [previewStore.open, previewStore.note], () => { void loadPassages(); });

async function markRead(item: PreviewPassage) {
  item.logging = true;
  try {
    await logEntriesStore.createLogEntry({
      date: dayjs().format('YYYY-MM-DD'),
      startVerseId: item.range.startVerseId,
      endVerseId: item.range.endVerseId,
    });
    item.logged = true;
  }
  catch {
    toastStore.add({ type: 'error', text: t('log_failed') });
  }
  finally {
    item.logging = false;
  }
}
</script>

<style scoped>
.passage-preview__note {
  margin: 0 0 var(--mbl-space-xs);
  white-space: pre-line;
  overflow-wrap: break-word;
}

.passage-preview__notice {
  padding-bottom: var(--mbl-space-sm);
  border-bottom: 1px solid var(--mbl-border-soft);
}

.passage-preview__passage {
  padding: var(--mbl-space-md) 0;
  border-bottom: 1px solid var(--mbl-border-soft);
}

.passage-preview__passage:last-child {
  border-bottom: 0;
}

.passage-preview__ref {
  margin: 0 0 var(--mbl-space-2xs);
  font-size: 1rem;
  font-weight: 700;
  color: var(--mbl-text-strong);
}

.passage-preview__ref--active {
  color: var(--mbl-link);
}

.passage-preview__actions {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-sm);
  margin-top: var(--mbl-space-xs);
}

.passage-preview__logged {
  font-weight: 600;
  color: var(--mbl-success);
}

.passage-preview__open {
  margin-left: auto;
  font-weight: 600;
}

.passage-preview__loading {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-xs);
}

.passage-preview__loading-line {
  height: 1rem;
  border-radius: var(--mbl-radius-sm);
  background: var(--mbl-bg-muted);
}
</style>

<i18n lang="json">
{
  "en": {
    "title": "Note passages",
    "load_failed": "Couldn't load this passage.",
    "mark_read": "Mark as read",
    "logged": "Logged",
    "log_failed": "Couldn't log your reading. Try again.",
    "open_in_reader": "Open in reader"
  },
  "de": {
    "title": "Bibelstellen der Notiz",
    "load_failed": "Diese Stelle konnte nicht geladen werden.",
    "mark_read": "Als gelesen markieren",
    "logged": "Protokolliert",
    "log_failed": "Lesen konnte nicht protokolliert werden. Versuche es erneut.",
    "open_in_reader": "Im Leser öffnen"
  },
  "es": {
    "title": "Pasajes de la nota",
    "load_failed": "No se pudo cargar este pasaje.",
    "mark_read": "Marcar como leído",
    "logged": "Registrado",
    "log_failed": "No se pudo registrar tu lectura. Inténtalo de nuevo.",
    "open_in_reader": "Abrir en el lector"
  },
  "fr": {
    "title": "Passages de la note",
    "load_failed": "Impossible de charger ce passage.",
    "mark_read": "Marquer comme lu",
    "logged": "Enregistré",
    "log_failed": "Impossible d'enregistrer votre lecture. Réessayez.",
    "open_in_reader": "Ouvrir dans le lecteur"
  },
  "ko": {
    "title": "노트의 본문",
    "load_failed": "이 본문을 불러오지 못했습니다.",
    "mark_read": "읽음으로 표시",
    "logged": "기록됨",
    "log_failed": "읽기를 기록하지 못했습니다. 다시 시도하세요.",
    "open_in_reader": "읽기 화면에서 열기"
  },
  "pt": {
    "title": "Passagens da nota",
    "load_failed": "Não foi possível carregar esta passagem.",
    "mark_read": "Marcar como lido",
    "logged": "Registrado",
    "log_failed": "Não foi possível registrar sua leitura. Tente novamente.",
    "open_in_reader": "Abrir no leitor"
  },
  "uk": {
    "title": "Уривки запису",
    "load_failed": "Не вдалося завантажити цей уривок.",
    "mark_read": "Позначити як прочитане",
    "logged": "Записано",
    "log_failed": "Не вдалося записати читання. Спробуйте ще раз.",
    "open_in_reader": "Відкрити в читанні"
  }
}
</i18n>
