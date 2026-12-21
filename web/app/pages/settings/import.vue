<template>
  <div>
    <h2 class="mbl-title mbl-title--4">
      {{ ts('sections.import') }}
    </h2>
    <p>{{ t('you_can_import') }}</p>
    <div class="mbl-file-block">
      <label v-if="hydrated" class="mbl-file">
        <input class="mbl-file__input" type="file" multiple data-testid="import-file-input" @change="onFileChange">
        <span class="mbl-file__cta">
          <span class="mbl-file__text">{{ t('choose_a_file') }}</span>
        </span>
      </label>
      <label v-else class="mbl-file">
        <span class="mbl-file__cta">
          <span class="mbl-file__text">{{ t('choose_a_file') }}</span>
        </span>
      </label>
    </div>
    <hr>
    <div v-if="showLookBackReset" class="mbl-message mbl-message--info">
      <div class="mbl-message__body">
        <p>{{ t('tracker_start_message_1') }}</p>
        <p>{{ t('tracker_start_message_2', { startDate: earliestDate }) }}</p>
        <div class="mbl-button-group">
          <button class="mbl-button mbl-button--primary" :disabled="savingLookBackDate" @click="updateLookBackDate">
            {{ t('update_tracker_start_date') }}
          </button>
          <button class="mbl-button" @click="showLookBackReset = false">
            {{ t('keep_tracker_start_date') }}
          </button>
        </div>
      </div>
    </div>
    <h3 class="mbl-title mbl-title--5">
      {{ t('import_progress') }}
    </h3>
    <div class="mbl-box">
      <div class="mbl-table-wrap">
        <table class="mbl-table mbl-table--full">
          <thead>
            <tr>
              <th>{{ tc('form.date') }}</th>
              <th>{{ t('passage') }}</th>
              <th>{{ t('status') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!importRows.length">
              <td colspan="3">
                {{ t('no_entries') }}
              </td>
            </tr>
            <tr v-for="(row, i) in importRows" :key="i" data-testid="import-row">
              <td>{{ row.date }}</td>
              <td>
                <span v-if="row.startVerseId !== null">
                  {{ displayVerseRange(row.startVerseId!, row.endVerseId!) }}
                </span>
                <span v-else>{{ row.verseRange }}</span>
              </td>
              <td data-testid="import-row-status">
                {{ row.status }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { Bible, runWithConcurrencyLimit } from '@mybiblelog/shared';
import { useToastStore } from '~/stores/toast';
import { useLogEntriesStore } from '~/stores/log-entries';
import { useUserSettingsStore } from '~/stores/user-settings';
import { useAppInitStore } from '~/stores/app-init';

dayjs.extend(customParseFormat);

definePageMeta({ middleware: ['auth'] });
const { t, locale } = useTranslation('settings', { keyPrefix: 'settingsImportPage' });
const { t: tc } = useTranslation('common');
const { t: ts } = useTranslation('settings');
useHead({ title: () => ts('sections.import'), meta: [{ name: 'robots', content: 'noindex' }] });

const toastStore = useToastStore();
const logEntriesStore = useLogEntriesStore();
const userSettingsStore = useUserSettingsStore();

type ImportRow = {
  date: string | null;
  startVerseId: number | null;
  endVerseId: number | null;
  verseRange: string;
  status: string;
};

const importRows = ref<ImportRow[]>([]);
const earliestDate = ref<string | null>(null);
const showLookBackReset = ref(false);
const savingLookBackDate = ref(false);

const MAX_IMPORT_ROWS = 1000;
const IMPORT_CONCURRENCY = 4;

const hydrated = useHydrated();
onMounted(async () => {
  await useAppInitStore().loadUserData();
});

function displayVerseRange(startVerseId: number, endVerseId: number) {
  return Bible.displayVerseRange(startVerseId, endVerseId, locale.value);
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', e => resolve(e.target!.result as string));
    reader.addEventListener('error', reject);
    reader.readAsText(file);
  });
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let field = '';
  let inQuotes = false;
  for (const char of line) {
    if (char === '"') { inQuotes = !inQuotes; }
    else if (char === ',' && !inQuotes) { fields.push(field); field = ''; }
    else { field += char; }
  }
  fields.push(field);
  return fields;
}

function splitCsvLines(csvText: string): string[] {
  return csvText.trim().split('\n').filter(l => l.trim());
}

function parseCsvToRows(csvText: string): ImportRow[] {
  let rows: string[][];
  try {
    rows = splitCsvLines(csvText).map(parseCsvLine);
  }
  catch {
    return [];
  }
  return rows.map(([inputDate = '', verseRange = '']) => {
    const isValidDate = dayjs(inputDate, 'YYYY-MM-DD', true).isValid();
    const date = isValidDate ? inputDate : null;
    let startVerseId: number | null = null;
    let endVerseId: number | null = null;
    let status: string;
    try {
      const parsed = Bible.parseVerseRange(verseRange, locale.value);
      if (!parsed) { throw new Error('Invalid verse range'); }
      startVerseId = parsed.startVerseId;
      endVerseId = parsed.endVerseId;
      status = t('status_todo');
    }
    catch {
      status = t('status_invalid');
    }
    return { date, startVerseId, endVerseId, verseRange, status };
  });
}

async function createImportedRows() {
  const pendingKeys = new Set<string>();

  await runWithConcurrencyLimit(importRows.value, IMPORT_CONCURRENCY, async (row) => {
    if (row.status === t('status_invalid') || row.startVerseId === null || row.date === null) {
      row.status = t('status_invalid');
      return;
    }
    row.status = t('status_checking');

    const key = `${row.date}|${row.startVerseId}|${row.endVerseId}`;
    const existing = pendingKeys.has(key) || logEntriesStore.logEntries.find(e =>
      e.date === row.date && e.startVerseId === row.startVerseId && e.endVerseId === row.endVerseId,
    );

    if (row.date && (!earliestDate.value || row.date < earliestDate.value)) {
      earliestDate.value = row.date;
    }

    if (existing) {
      row.status = t('status_already_exists');
      return;
    }

    pendingKeys.add(key);
    row.status = t('status_importing');
    await logEntriesStore.createLogEntry({
      date: row.date,
      startVerseId: row.startVerseId as number,
      endVerseId: row.endVerseId as number,
    });
    row.status = t('status_imported');
  });
}

async function onFileChange(event: Event) {
  const files = (event.target as HTMLInputElement).files;
  if (!files?.length) { return; }

  importRows.value = [];
  const fileEntries = await Promise.all(
    Array.from(files).map(async file => ({ file, text: await readFile(file) })),
  );

  const totalRows = fileEntries.reduce((sum, { text }) => sum + splitCsvLines(text).length, 0);
  if (totalRows > MAX_IMPORT_ROWS) {
    toastStore.add({ type: 'error', text: t('too_many_rows', { count: totalRows, max: MAX_IMPORT_ROWS }) });
    return;
  }

  for (const { file, text } of fileEntries) {
    const rows = parseCsvToRows(text);
    if (!rows.length) {
      toastStore.add({ type: 'error', text: t('unable_to_parse', { filename: file.name }) });
      return;
    }
    importRows.value.push(...rows);
  }

  if (!importRows.value.length) {
    toastStore.add({ type: 'error', text: t('unable_to_parse_any') });
    return;
  }

  try {
    await createImportedRows();
    toastStore.add({ type: 'success', text: t('success', { count: importRows.value.length }) });
    const lookBackDate = userSettingsStore.settings?.lookBackDate;
    if (earliestDate.value && lookBackDate && earliestDate.value < lookBackDate) {
      showLookBackReset.value = true;
    }
  }
  catch {
    toastStore.add({ type: 'error', text: t('error_creating') });
  }
}

async function updateLookBackDate() {
  if (savingLookBackDate.value) { return; }
  savingLookBackDate.value = true;
  try {
    await userSettingsStore.updateSettings({ lookBackDate: earliestDate.value! });
    toastStore.add({ type: 'success', text: t('tracker_start_updated') });
    showLookBackReset.value = false;
  }
  finally {
    savingLookBackDate.value = false;
  }
}
</script>

<style scoped>
p { margin-bottom: var(--mbl-space-md); }
</style>
