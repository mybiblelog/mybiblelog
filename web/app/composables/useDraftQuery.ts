import type { Ref } from 'vue';
import {
  applyDraftQuery,
  initDraftQuery,
  isDraftDirty,
  setDraftFields,
  syncDraftFromApplied,
  type DraftQueryState,
} from '@mybiblelog/shared';

/**
 * Vue wrapper around the shared draft-query transitions, used by the
 * query-manager components (log entries, passage notes). The draft is pushed to
 * the parent via `emit('apply', …)` when the user applies it, and reset via
 * `emit('cancel')` on cancel. See `shared/query/draft-query.ts` for the rules
 * `normalize` must follow.
 */
export function useDraftQuery<T extends object>(
  getAppliedQuery: () => Partial<T> | null | undefined,
  normalize: (query: Partial<T> | null | undefined) => T,
  emit: {
    (event: 'apply', value: T): void;
    (event: 'cancel'): void;
  },
) {
  const initial = initDraftQuery(getAppliedQuery(), normalize);
  const baseline = ref(initial.baseline) as Ref<T>;
  const draft = ref(initial.draft) as Ref<T>;

  const current = (): DraftQueryState<T> => ({ draft: draft.value, baseline: baseline.value });
  const commit = (state: DraftQueryState<T>) => {
    baseline.value = state.baseline;
    draft.value = state.draft;
  };

  const isDirty = computed(() => isDraftDirty(current()));

  function setDraft(update: Partial<T>) {
    draft.value = setDraftFields(current(), update).draft;
  }

  function resetDraftToApplied() {
    commit(initDraftQuery(getAppliedQuery(), normalize));
  }

  // Keep the draft in sync when the parent pushes a new applied query, but only
  // while the user has no in-progress edits — otherwise their draft is clobbered.
  watch(getAppliedQuery, () => {
    const next = syncDraftFromApplied(current(), getAppliedQuery(), normalize);
    if (next.draft !== draft.value) { commit(next); }
  }, { deep: true });

  function applyDraft() {
    const { state, applied } = applyDraftQuery(current(), normalize);
    commit(state);
    emit('apply', applied);
  }

  function cancelDraft() {
    resetDraftToApplied();
    emit('cancel');
  }

  return { draft, isDirty, applyDraft, cancelDraft, setDraft, resetDraftToApplied };
}
