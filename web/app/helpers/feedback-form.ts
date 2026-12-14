import { watch } from 'vue';
import type { Ref } from 'vue';
import type { ApiErrorDetail, FeedbackInput, Translator } from '@mybiblelog/shared';
import type { Terr } from '~/plugins/translate-api';

/**
 * Prefers the form's own wording for field errors it knows about (e.g.
 * `message_required`), falling back to the generic API error translation.
 * `translator` must be scoped to the calling component's messages; its `te`
 * is what decides between the two.
 */
export const makeFeedbackFieldError = (
  translator: Translator,
  terr: Terr,
) => (detail: ApiErrorDetail): string => {
  const key = `${detail.field}_${detail.code}`;
  return translator.te?.(key) ? translator.t(key) : terr(detail);
};

export const clearFeedbackErrorsOnEdit = (
  form: Ref<FeedbackInput>,
  errors: Ref<Record<string, ApiErrorDetail>>,
) => {
  for (const field of ['email', 'message'] as const) {
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- `field` is the fixed 'email' | 'message' union
    watch(() => form.value[field], () => { delete errors.value[field]; });
  }
};
