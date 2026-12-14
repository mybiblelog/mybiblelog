<template>
  <div>
    <h2 class="mbl-title mbl-title--4">
      {{ ts('sections.export') }}
    </h2>
    <p>{{ t('you_can_download') }}</p>
    <br>

    <h2 class="mbl-title mbl-title--5">
      {{ t('reading_log_title') }}
    </h2>
    <p>{{ t('reading_log_info_1') }}</p>
    <p>{{ t('reading_log_info_2') }}</p>
    <button class="mbl-button mbl-button--primary" data-testid="export-log-csv-button" :disabled="!hydrated" @click="downloadLogEntriesCSV">
      {{ t('reading_log_cta') }}
    </button>
    <hr>

    <h2 class="mbl-title mbl-title--5">
      {{ t('notes_title') }}
    </h2>
    <div class="mbl-message">
      <div class="mbl-message__body">
        {{ t('notes_info') }}
      </div>
    </div>

    <h2 class="mbl-title mbl-title--6">
      {{ t('notes_text_title') }}
    </h2>
    <p>{{ t('notes_text_info') }}</p>
    <p>
      <button class="mbl-button mbl-button--primary" data-testid="export-notes-text-button" :disabled="!hydrated" @click="downloadNotesTextFile">
        {{ t('notes_text_cta') }}
      </button>
    </p>

    <h2 class="mbl-title mbl-title--6">
      {{ t('notes_json_title') }}
    </h2>
    <p>{{ t('notes_json_info') }}</p>
    <p>
      <button class="mbl-button mbl-button--primary" data-testid="export-notes-json-button" :disabled="!hydrated" @click="downloadNotesJsonFile">
        {{ t('notes_json_cta') }}
      </button>
    </p>
  </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import { Bible, fetchPassageNoteTags, type PassageNote, type PassageNoteTag, UnknownApiError, mapFormErrors } from '@mybiblelog/shared';
import { useToastStore } from '~/stores/toast';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useAppInitStore } from '~/stores/app-init';

definePageMeta({ middleware: ['auth'] });
const { t, locale } = useTranslation('settings', { keyPrefix: 'settingsExportPage' });
const { t: ts } = useTranslation('settings');
useHead({ title: () => ts('sections.export'), meta: [{ name: 'robots', content: 'noindex' }] });

const logEntriesStore = useLogEntriesStore();
const { $http } = useNuxtApp();

let logCsvCache = '';
let notesTextCache = '';
let notesJsonCache = '';

const hydrated = useHydrated();
onMounted(async () => {
  await useAppInitStore().loadUserData();
});

function generateDownload(filename: string, dataString: string) {
  const blob = new Blob([dataString], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.cssText = 'display:none';
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  // Delay cleanup so the browser can initiate the download before the URL is revoked
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.parentElement?.removeChild(a);
  }, 5000);
}

function csvRow(values: string[]): string {
  return values.map(v => (/[,"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(',');
}

function downloadLogEntriesCSV() {
  if (!logCsvCache) {
    const rows = logEntriesStore.logEntries.map(entry => [
      String(entry.date),
      Bible.displayVerseRange(entry.startVerseId, entry.endVerseId, locale.value),
    ]);
    logCsvCache = rows.map(csvRow).join('\n') + '\n';
  }
  const today = dayjs().format('YYYY-MM-DD');
  generateDownload(t('reading_log_filename', { today }), logCsvCache);
}

// Unparsed on purpose: the export carries the full server payload, including
// fields the shared parser drops (e.g. each passage's USFM `passage`).
async function loadAllNotes(): Promise<PassageNote[]> {
  const allNotes: PassageNote[] = [];
  let offset = 0;
  // Defensive cap so a malformed/unexpected API response can never spin this loop forever.
  const MAX_PAGES = 1000;
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, meta } = await $http.get<PassageNote[]>(`/api/passage-notes?offset=${offset}`);
    if (!data.length) { break; }
    allNotes.push(...data);
    // `meta.pagination.size` is the total matching record count, not the page size, so advance
    // the offset by the number of items actually returned rather than an assumed page size.
    offset += data.length;
    const total = (meta as { pagination?: { size?: number } } | undefined)?.pagination?.size;
    if (typeof total === 'number' && allNotes.length >= total) { break; }
  }
  return allNotes;
}

async function downloadNotesTextFile() {
  const toastStore = useToastStore();
  if (!notesTextCache) {
    try {
      const tags = await fetchPassageNoteTags($http);
      const notes = await loadAllNotes();
      const NOTES_HEADING = t('notes_export_heading_notes');
      const TAGS_HEADING = t('notes_export_heading_tags');
      const noteTexts = notes.map(note => generateNoteText(note, tags));
      const tagTexts = tags.map(generateTagText);
      notesTextCache = [
        t('notes_export_title'),
        `\n\n===========\n${NOTES_HEADING}\n===========\n\n`,
        noteTexts.join('\n\n---------------\n\n'),
        `\n\n===========\n${TAGS_HEADING}\n===========\n\n`,
        tagTexts.join('\n\n---------------\n\n'),
      ].join('');
    }
    catch {
      toastStore.add({ type: 'error', text: String(mapFormErrors(new UnknownApiError())?._form ?? '') });
      return;
    }
  }
  const today = dayjs().format('YYYY-MM-DD');
  generateDownload(t('notes_text_filename', { today }), notesTextCache);
}

async function downloadNotesJsonFile() {
  const toastStore = useToastStore();
  if (!notesJsonCache) {
    try {
      const tags = await fetchPassageNoteTags($http);
      const notes = await loadAllNotes();
      notesJsonCache = JSON.stringify({ notes, tags });
    }
    catch {
      toastStore.add({ type: 'error', text: String(mapFormErrors(new UnknownApiError())?._form ?? '') });
      return;
    }
  }
  const today = dayjs().format('YYYY-MM-DD');
  generateDownload(t('notes_json_filename', { today }), notesJsonCache);
}

function generateNoteText(note: PassageNote, tags: PassageNoteTag[]) {
  const dateTimeFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeStyle: 'long' } as Intl.DateTimeFormatOptions);
  const noteDate = dateTimeFormat.format(new Date(String(note.createdAt ?? '')));
  const PASSAGES_HEADING = t('notes_export_heading_passages');
  const TAGS_HEADING = t('notes_export_heading_tags');
  let result = noteDate;
  if (note.passages?.length) {
    result += '\n\n' + `${PASSAGES_HEADING}:\n`;
    const passages = note.passages.map(p =>
      Bible.displayVerseRange(p.startVerseId, p.endVerseId));
    result += passages.map(p => `* ${p}`).join('\n');
  }
  if (note.tags?.length) {
    const tagLabels = note.tags
      .map((tagId) => {
        const tag = tags.find(t => t.id === tagId);
        return tag ? tag.label : null;
      })
      .filter(Boolean);
    if (tagLabels.length) {
      result += '\n\n' + `${TAGS_HEADING}:\n`;
      result += tagLabels.map(tag => `* ${tag}`).join('\n');
    }
  }
  if (note.content?.length) {
    result += '\n\n- - - - -\n\n' + note.content;
  }
  return result;
}

function generateTagText(tag: PassageNoteTag) {
  let result = String(tag.label);
  if (tag.description) { result += '\n\n' + tag.description; }
  return result;
}
</script>

<style scoped>
p { margin-bottom: var(--mbl-space-md); }
</style>
