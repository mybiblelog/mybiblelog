import type { ApiErrorDetail } from '../platform/api-error.js';
import { FEEDBACK_MESSAGE_MAX_LENGTH, type FeedbackInput } from './api.js';

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

/**
 * Client-side validation for the feedback form, mirroring the API's
 * `feedbackBodySchema` so the user gets immediate feedback without a round
 * trip. Errors use the same `ApiErrorDetail` codes the API returns, so client
 * and server errors render identically. The API remains the source of truth.
 */
export const validateFeedbackForm = (
  form: Pick<FeedbackInput, 'email' | 'message'>,
): Record<string, ApiErrorDetail> => {
  const errors: Record<string, ApiErrorDetail> = {};

  const email = form.email.trim();
  if (!email) {
    errors.email = { field: 'email', code: 'required' };
  }
  else if (!EMAIL_PATTERN.test(email)) {
    errors.email = { field: 'email', code: 'not_valid' };
  }

  const message = form.message.trim();
  if (!message) {
    errors.message = { field: 'message', code: 'required' };
  }
  else if (message.length > FEEDBACK_MESSAGE_MAX_LENGTH) {
    errors.message = { field: 'message', code: 'max_length', properties: { maxlength: FEEDBACK_MESSAGE_MAX_LENGTH } };
  }

  return errors;
};
