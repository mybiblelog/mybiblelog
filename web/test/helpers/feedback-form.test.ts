import { describe, it, expect, vi } from 'vitest';
import { nextTick, ref } from 'vue';
import type { ApiErrorDetail } from '@mybiblelog/shared';
import { clearFeedbackErrorsOnEdit, makeFeedbackFieldError } from '~/helpers/feedback-form';

const valid = { email: 'reader@example.com', kind: 'bug' as const, message: 'Something is broken' };

describe('makeFeedbackFieldError', () => {
  const t = (key: string) => `local:${key}`;
  const terr = vi.fn((detail: string | ApiErrorDetail) => `api:${typeof detail === 'string' ? detail : detail.code}`);

  it('uses the form-specific translation when one exists', () => {
    const fieldError = makeFeedbackFieldError({ locale: 'en', t, te: key => key === 'message_required' }, terr);
    expect(fieldError({ field: 'message', code: 'required' })).toBe('local:message_required');
  });

  it('falls back to the generic API error translation', () => {
    const fieldError = makeFeedbackFieldError({ locale: 'en', t, te: () => false }, terr);
    expect(fieldError({ field: 'message', code: 'max_length' })).toBe('api:max_length');
  });
});

describe('clearFeedbackErrorsOnEdit', () => {
  it('clears only the edited field\'s error', async () => {
    const form = ref({ ...valid });
    const errors = ref<Record<string, ApiErrorDetail>>({
      email: { field: 'email', code: 'not_valid' },
      message: { field: 'message', code: 'required' },
    });
    clearFeedbackErrorsOnEdit(form, errors);

    form.value.message = 'edited';
    await nextTick();
    expect(Object.keys(errors.value)).toEqual(['email']);
  });
});
