<template>
  <div class="no-print">
    <button
      v-if="authStore.loggedIn"
      class="floating-action-button"
      data-testid="floating-feedback-button"
      :aria-label="tf('give_feedback')"
      :disabled="!mounted"
      @click="openModal"
    >
      <feedback-icon fill="var(--mbl-on-accent)" width="28px" height="28px" />
    </button>

    <app-modal
      :open="feedbackModalStore.open"
      :title="t('feedback_form')"
      @close="close"
    >
      <template #content>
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
      </template>
    </app-modal>
  </div>
</template>

<script setup lang="ts">
import { FEEDBACK_MESSAGE_MAX_LENGTH, postFeedback, type FeedbackInput, ApiError, UnknownApiError, type ApiErrorDetail, mapFormErrors, validateFeedbackForm } from '@mybiblelog/shared';
import AppModal from '~/components/popups/AppModal.vue';
import FeedbackIcon from '~/components/svg/FeedbackIcon.vue';
import { useAuthStore } from '~/stores/auth';
import { useDialogStore } from '~/stores/dialog';
import { useFeedbackModalStore } from '~/stores/feedback-modal';
import { createTranslator } from '~/helpers/translator';
import { confirmDiscardIfDirty } from '~/helpers/confirm-discard';
import { clearFeedbackErrorsOnEdit, makeFeedbackFieldError } from '~/helpers/feedback-form';

const { t, te, locale } = useTranslation('feedback', { keyPrefix: 'form' });
const { t: tButton } = useTranslation('feedback', { keyPrefix: 'floatingFeedbackButton' });
const { t: tf } = useTranslation('feedback');
const { $http, $terr } = useNuxtApp();
const authStore = useAuthStore();
const dialogStore = useDialogStore();
const feedbackModalStore = useFeedbackModalStore();

const mounted = ref(false);
onMounted(() => { mounted.value = true; });

const initialForm = (): FeedbackInput => ({
  email: authStore.user?.email || '',
  kind: 'bug',
  message: '',
});

const form = ref(initialForm());
const errors = ref<Record<string, ApiErrorDetail>>({});
const submitting = ref(false);

const isDirty = computed(() =>
  form.value.message !== '' || form.value.kind !== 'bug',
);

function openModal() {
  form.value = initialForm();
  errors.value = {};
  feedbackModalStore.openModal();
}

async function close() {
  const proceed = await confirmDiscardIfDirty(isDirty.value, tButton('are_you_sure_close'));
  if (!proceed) { return; }
  feedbackModalStore.closeModal();
}

const fieldError = makeFeedbackFieldError(createTranslator({ t, te, locale }), $terr);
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
    feedbackModalStore.closeModal();
  }
  catch (err) {
    errors.value = mapFormErrors(err instanceof ApiError ? err : new UnknownApiError());
  }
  finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.floating-action-button {
  position: fixed;
  bottom: var(--mbl-fab-offset);
  right: var(--mbl-fab-offset);
  width: var(--mbl-fab-size);
  height: var(--mbl-fab-size);
  border-radius: var(--mbl-radius-circle);
  background-color: var(--secondary-color);
  color: var(--mbl-on-accent);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--mbl-shadow-floating);
  transition: all 0.3s ease;
  z-index: var(--z-index-action-button);
  text-decoration: none;
  border: none;
  cursor: pointer;
}

.floating-action-button:hover {
  background-color: var(--secondary-color-hover);
  box-shadow: var(--mbl-shadow-floating-hover);
  transform: translateY(-2px);
}
</style>
