import type { Ref } from 'vue';
import {
  filterFieldsFromPassageRange,
  passageRangeFromFilter,
  type PassageFilterRange,
  type PassageRangeFilterFields,
} from '@mybiblelog/shared';

/**
 * Bridges a draft query's flat `filterPassageStartVerseId` / `filterPassageEndVerseId`
 * fields and the `{ startVerseId, endVerseId } | null` shape that `VerseInput`
 * consumes. Writes go through the owning draft's `setDraft` so dirty-tracking
 * stays correct.
 */
export function usePassageRangeModel<T extends PassageRangeFilterFields>(
  draft: Ref<T>,
  setDraft: (update: { filterPassageStartVerseId: number; filterPassageEndVerseId: number }) => void,
) {
  return computed<PassageFilterRange | null>({
    get: () => passageRangeFromFilter(draft.value),
    set: (range: PassageFilterRange | null) => setDraft(filterFieldsFromPassageRange(range)),
  });
}
