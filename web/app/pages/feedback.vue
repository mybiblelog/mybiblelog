<template>
  <main>
    <div class="content-column">
      <h1 class="mbl-title">
        {{ t('feedback_form') }}
      </h1>
      <div class="mbl-content">
        <p>{{ t('intro_p1') }}</p>
        <p>{{ t('intro_p2') }}</p>
      </div>

      <form data-testid="feedback-form" novalidate @submit.prevent="submitFeedback">
        <div v-if="errors._form" class="mbl-help mbl-help--danger">
          {{ $terr(errors._form) }}
        </div>
        <div class="mbl-field">
          <label class="mbl-label">{{ t('your_email') }}</label>
          <div class="mbl-control">
            <input
              v-model="form.email"
              class="mbl-input"
              type="email"
              data-testid="feedback-email"
              :placeholder="t('your_email')"
              :disabled="authStore.loggedIn"
            >
            <div v-if="errors.email" class="mbl-help mbl-help--danger" data-testid="feedback-email-error">
              {{ fieldError(errors.email) }}
            </div>
          </div>
        </div>
        <div class="mbl-field">
          <label class="mbl-label">{{ t('what_kind') }}</label>
          <div class="mbl-control">
            <div class="mbl-select">
              <select v-model="form.kind" data-testid="feedback-kind">
                <option value="bug">
                  {{ t('bug_report') }}
                </option>
                <option value="feature">
                  {{ t('feature_request') }}
                </option>
                <option value="comment">
                  {{ t('general_comment') }}
                </option>
              </select>
            </div>
          </div>
        </div>
        <div class="mbl-field">
          <label class="mbl-label">{{ t('feedback_details') }}</label>
          <div class="mbl-control">
            <textarea
              v-model="form.message"
              class="mbl-textarea"
              data-testid="feedback-message"
              :maxlength="FEEDBACK_MESSAGE_MAX_LENGTH"
              :placeholder="t('feedback_details')"
            />
            <div v-if="errors.message" class="mbl-help mbl-help--danger" data-testid="feedback-message-error">
              {{ fieldError(errors.message) }}
            </div>
          </div>
        </div>
        <div class="mbl-field">
          <div class="mbl-control">
            <button class="mbl-button mbl-button--primary" type="submit" data-testid="feedback-submit" :disabled="submitting">
              {{ t('submit_feedback') }}
            </button>
          </div>
        </div>
      </form>
    </div>
    <content-page-footer />
  </main>
</template>

<script setup lang="ts">
import { FEEDBACK_MESSAGE_MAX_LENGTH, postFeedback, type FeedbackInput } from '@mybiblelog/shared';
import ContentPageFooter from '~/components/content/PageFooter.vue';
import { useAuthStore } from '~/stores/auth';
import { useDialogStore } from '~/stores/dialog';
import { ApiError, UnknownApiError } from '~/helpers/api-error';
import type { ApiErrorDetail } from '~/helpers/api-error';
import mapFormErrors from '~/helpers/map-form-errors';
import {
  clearFeedbackErrorsOnEdit,
  makeFeedbackFieldError,
  validateFeedbackForm,
} from '~/helpers/feedback-form';

const { t, te } = useComponentI18n('pages/feedback');
const { $http, $terr } = useNuxtApp();
useHead({ title: () => t('feedback_form'), meta: [{ name: 'robots', content: 'noindex' }] });

const authStore = useAuthStore();
const dialogStore = useDialogStore();

const initialForm = (): FeedbackInput => ({
  email: authStore.user?.email || '',
  kind: 'bug',
  message: '',
});

const form = ref(initialForm());
const errors = ref<Record<string, ApiErrorDetail>>({});
const submitting = ref(false);

const fieldError = makeFeedbackFieldError(t, te, $terr);
clearFeedbackErrorsOnEdit(form, errors);

async function submitFeedback() {
  if (submitting.value) { return; }
  errors.value = validateFeedbackForm(form.value);
  if (Object.keys(errors.value).length) { return; }
  submitting.value = true;
  try {
    await postFeedback($http, {
      email: form.value.email,
      kind: form.value.kind,
      message: form.value.message,
    });
    form.value = initialForm();
    await dialogStore.alert({ message: t('feedback_submitted') });
  }
  catch (err) {
    errors.value = mapFormErrors(err instanceof ApiError ? err : new UnknownApiError());
  }
  finally {
    submitting.value = false;
  }
}
</script>
