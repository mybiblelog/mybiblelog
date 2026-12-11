<template>
  <div class="log-entries-query-manager">
    <div>
      <div class="mbl-field">
        <label class="mbl-label">{{ t('first_date') }}</label>
        <div class="mbl-control">
          <input
            v-model.trim="draft.startDate"
            class="mbl-input"
            type="date"
            :max="draft.endDate || undefined"
          >
        </div>
      </div>

      <div class="mbl-field">
        <label class="mbl-label">{{ t('last_date') }}</label>
        <div class="mbl-control">
          <input
            v-model.trim="draft.endDate"
            class="mbl-input"
            type="date"
            :min="draft.startDate || undefined"
          >
        </div>
      </div>

      <hr class="log-entries-query-manager__divider">

      <div class="mbl-field">
        <label class="mbl-label">{{ tc('view_options.filter_by_passage') }}</label>
        <verse-input v-model="passageRangeModel" :multi-verse="true" />
      </div>

      <hr class="log-entries-query-manager__divider">

      <div class="mbl-field">
        <label class="mbl-label">{{ tc('sort.label') }}</label>
        <div class="mbl-control">
          <label class="mbl-radio">
            <input v-model="draft.sortDirection" type="radio" value="descending">
            {{ tc('sort.newest_first') }}
          </label>
        </div>
        <div class="mbl-control">
          <label class="mbl-radio">
            <input v-model="draft.sortDirection" type="radio" value="ascending">
            {{ tc('sort.oldest_first') }}
          </label>
        </div>
      </div>

      <hr class="log-entries-query-manager__divider">

      <div class="mbl-field">
        <label class="mbl-label">{{ tc('view_options.page_size') }}</label>
        <div class="mbl-control">
          <div class="mbl-select">
            <select :value="draft.limit" @change="draft.limit = Number(($event.target as HTMLSelectElement).value)">
              <option :value="10">
                {{ t('page_size_option', { n: 10 }) }}
              </option>
              <option :value="20">
                {{ t('page_size_option', { n: 20 }) }}
              </option>
              <option :value="50">
                {{ t('page_size_option', { n: 50 }) }}
              </option>
            </select>
          </div>
        </div>
      </div>

      <div class="log-entries-query-manager__actions">
        <button class="mbl-button mbl-button--primary" type="button" :disabled="!isDirty" @click="applyDraft">
          {{ tc('actions.apply') }}
        </button>
        <button class="mbl-button mbl-button--light" type="button" :disabled="!isDirty" @click="cancelDraft">
          {{ tc('actions.cancel') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import VerseInput from '~/components/forms/VerseInput.vue';
import { useDialogStore } from '~/stores/dialog';
import type { LogEntriesSortDirection } from '@mybiblelog/shared';

type ManagedDraft = {
  limit: number;
  sortDirection: LogEntriesSortDirection;
  startDate: string;
  endDate: string;
  filterPassageStartVerseId: number;
  filterPassageEndVerseId: number;
};

type AppliedQueryLike = Partial<ManagedDraft>;

const props = withDefaults(defineProps<{
  appliedQuery?: AppliedQueryLike;
}>(), {
  appliedQuery: () => ({}),
});

const emit = defineEmits<{
  apply: [value: ManagedDraft];
  cancel: [];
}>();

const { t } = useTranslation('log', { keyPrefix: 'logEntriesQueryManager' });
const { t: tc } = useTranslation('common');

const DEFAULT_DRAFT: ManagedDraft = {
  limit: 10,
  sortDirection: 'descending',
  startDate: '',
  endDate: '',
  filterPassageStartVerseId: 0,
  filterPassageEndVerseId: 0,
};

function normalizeDateString(value: unknown): string {
  const v = `${value ?? ''}`.trim();
  if (!v) { return ''; }
  return dayjs(v, 'YYYY-MM-DD', true).isValid() ? v : '';
}

function pickManagedQuery(query: AppliedQueryLike | null | undefined): ManagedDraft {
  const q = query || {};
  return {
    limit: Number(q.limit ?? DEFAULT_DRAFT.limit),
    sortDirection: q.sortDirection ?? DEFAULT_DRAFT.sortDirection,
    startDate: normalizeDateString(q.startDate ?? DEFAULT_DRAFT.startDate),
    endDate: normalizeDateString(q.endDate ?? DEFAULT_DRAFT.endDate),
    filterPassageStartVerseId: Number(q.filterPassageStartVerseId ?? DEFAULT_DRAFT.filterPassageStartVerseId),
    filterPassageEndVerseId: Number(q.filterPassageEndVerseId ?? DEFAULT_DRAFT.filterPassageEndVerseId),
  };
}

const { draft, isDirty, applyDraft, cancelDraft, setDraft, resetDraftToApplied } = useDraftQuery<ManagedDraft>(
  () => props.appliedQuery,
  pickManagedQuery,
  emit,
);

const passageRangeModel = usePassageRangeModel(draft, setDraft);

async function confirmAndReset() {
  const dialogStore = useDialogStore();
  const confirmed = await dialogStore.confirm({ message: t('reset_confirm') });
  if (!confirmed) { return; }

  const update = pickManagedQuery(JSON.parse(JSON.stringify(DEFAULT_DRAFT)));
  setDraft(update);
  applyDraft();
}

defineExpose({ confirmAndReset, cancelDraft, resetDraftToApplied });
</script>

<style scoped>
.log-entries-query-manager__divider { margin: var(--mbl-space-md) 0; }

.log-entries-query-manager__actions {
  display: flex;
  gap: var(--mbl-space-xs);
  margin-top: var(--mbl-space-md);
}
</style>
