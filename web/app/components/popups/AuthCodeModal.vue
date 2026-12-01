<template>
  <app-modal :open="store.isOpen" :title="title" @close="close">
    <template #content>
      <div class="auth-code-modal">
        <p
          v-if="showEmailStep"
          class="mbl-content auth-code-modal__instructions"
        >
          {{ t('reset_email_prompt') }}
        </p>
        <p
          v-else-if="!verified"
          class="mbl-content auth-code-modal__instructions"
        >
          {{ t('instructions') }}
        </p>
        <p
          v-else
          class="mbl-content auth-code-modal__verified"
          data-testid="auth-code-verified"
        >
          {{ verifiedMessage }}
        </p>
        <p v-if="displayEmail && !verified && !showEmailStep" class="auth-code-modal__email">
          <strong>{{ displayEmail }}</strong>
        </p>
        <div v-if="formError" class="mbl-help mbl-help--danger" data-testid="auth-code-error">
          {{ $terr(formError) }}
        </div>

        <!-- Step 0 (reset-password only): enter the account email to receive a code -->
        <div v-if="showEmailStep" class="mbl-field">
          <label class="mbl-label" for="authEmail">{{ t('email_label') }}</label>
          <div class="mbl-control">
            <input
              id="authEmail"
              ref="emailInput"
              v-model="emailModel"
              class="mbl-input"
              type="email"
              autocomplete="email"
              :disabled="submitting"
              data-testid="auth-code-email"
              @keyup.enter="submitEmailRequest"
            >
          </div>
        </div>

        <!-- Step 1: enter the emailed code (all flows) -->
        <div v-else-if="!verified" class="mbl-field">
          <label class="mbl-label" for="authCode">{{ t('code_label') }}</label>
          <div class="mbl-control">
            <input
              id="authCode"
              ref="codeInput"
              :value="code"
              class="mbl-input mbl-input--short"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              :maxlength="CODE_LENGTH"
              :disabled="submitting"
              data-testid="auth-code-input"
              @input="onCodeInput"
              @keyup.enter="submitCode"
            >
          </div>
        </div>

        <!-- Step 2 (reset-password only): choose a new password once the code is valid -->
        <form v-else-if="showPasswordStep" @submit.prevent="submitResetComplete">
          <div class="mbl-field">
            <label class="mbl-label" for="authNewPassword">{{ t('new_password') }}</label>
            <div class="mbl-control">
              <input
                id="authNewPassword"
                ref="passwordInput"
                v-model="newPassword"
                class="mbl-input"
                type="password"
                name="newPassword"
                data-testid="auth-code-new-password"
              >
            </div>
          </div>
          <div class="mbl-field">
            <label class="mbl-label" for="authConfirmPassword">{{ t('confirm_new_password') }}</label>
            <div class="mbl-control">
              <input
                id="authConfirmPassword"
                v-model="confirmNewPassword"
                class="mbl-input"
                type="password"
                name="confirmNewPassword"
                data-testid="auth-code-confirm-password"
              >
            </div>
          </div>
        </form>
      </div>
    </template>
    <template #footer>
      <button
        v-if="showEmailStep"
        class="mbl-button mbl-button--primary"
        :disabled="submitting"
        data-testid="auth-code-send-code"
        @click="submitEmailRequest"
      >
        {{ t('send_code') }}
      </button>
      <button
        v-else-if="showPasswordStep"
        class="mbl-button mbl-button--primary"
        :disabled="submitting"
        data-testid="auth-code-password-submit"
        @click="submitResetComplete"
      >
        {{ t('submit') }}
      </button>
      <button
        v-else-if="!verified"
        class="mbl-button mbl-button--primary"
        :disabled="submitting || code.length !== CODE_LENGTH"
        data-testid="auth-code-submit"
        @click="submitCode"
      >
        {{ submitting ? t('verifying') : t('continue') }}
      </button>
      <button class="mbl-button mbl-button--light" :disabled="submitting" @click="close">
        {{ t('close') }}
      </button>
    </template>
  </app-modal>
</template>

<script setup lang="ts">
import { beginPasswordReset, completeEmailChange, completePasswordReset, validatePasswordResetCode, verifyEmail } from '@mybiblelog/shared';
import AppModal from '~/components/popups/AppModal.vue';
import { ApiError, UnknownApiError } from '~/helpers/api-error';
import type { ApiErrorDetail } from '~/helpers/api-error';
import mapFormErrors from '~/helpers/map-form-errors';
import { useAuthCodeStore } from '~/stores/auth-code';
import { useAuthStore } from '~/stores/auth';
import { useToastStore } from '~/stores/toast';
import { onAuthEvent, postAuthEvent } from '~/composables/auth-channel';

// Digits in a verification code. Mirrors the API's CODE_LENGTH; kept as a local
// constant so the web app doesn't import from the API package.
const CODE_LENGTH = 6;

// How long the "Code verified…" confirmation lingers before the verify-email and
// change-email flows finish and close/redirect, so the user sees it register.
const VERIFIED_NOTICE_MS = 900;

const { t } = useComponentI18n('components/popups/AuthCodeModal');
const store = useAuthCodeStore();
const authStore = useAuthStore();
const toastStore = useToastStore();
const localePath = useLocalePath();
const router = useRouter();
const { $http } = useNuxtApp();

const code = ref('');
const newPassword = ref('');
const confirmNewPassword = ref('');
// reset-password owns its own email step: the flow opens here (email pre-filled
// from the login form when available), sends the reset request itself, then
// advances to the code step. `requestSent` marks that transition.
const emailModel = ref('');
const requestSent = ref(false);
// True once the emailed code has been accepted, for every flow. It swaps the
// helper text for a confirmation and (for reset-password) reveals the password
// step; verify-email/change-email briefly show the notice, then complete.
const verified = ref(false);
const submitting = ref(false);
const formError = ref<ApiErrorDetail | string | null>(null);

const emailInput = ref<HTMLInputElement | null>(null);
const codeInput = ref<HTMLInputElement | null>(null);
const passwordInput = ref<HTMLInputElement | null>(null);

// The address the code was sent to (change-email delivers to the new address,
// so it differs from `store.email`, which stays the current/lookup address).
const displayEmail = computed(() => store.sentToEmail || store.email);

// Only reset-password shows the email step, and only until its request is sent.
const showEmailStep = computed(() => store.flow === 'reset-password' && !requestSent.value);
const showPasswordStep = computed(() => store.flow === 'reset-password' && verified.value);

const verifiedMessage = computed(() => {
  switch (store.flow) {
  case 'reset-password': return t('verified_reset');
  case 'change-email': return t('verified_change');
  default: return t('verified_verify');
  }
});

const title = computed(() => {
  switch (store.flow) {
  case 'reset-password': return t('title_reset_password');
  case 'change-email': return t('title_change_email');
  default: return t('title_verify_email');
  }
});

function resetLocalState() {
  code.value = '';
  newPassword.value = '';
  confirmNewPassword.value = '';
  // Pre-fill the email step from whatever the opener passed (e.g. the login form).
  emailModel.value = store.email;
  requestSent.value = false;
  verified.value = false;
  submitting.value = false;
  formError.value = null;
}

function focusCode() {
  nextTick(() => codeInput.value?.focus());
}

// Focus the input for whichever step the modal opens on.
function focusInitial() {
  nextTick(() => (showEmailStep.value ? emailInput.value : codeInput.value)?.focus());
}

function onCodeInput(event: Event) {
  const target = event.target as HTMLInputElement;
  code.value = target.value.replace(/\D/g, '').slice(0, CODE_LENGTH);
  // Keep the DOM value in sync when non-digits were stripped.
  target.value = code.value;
}

function setError(err: unknown) {
  const mapped = mapFormErrors(err instanceof ApiError ? err : new UnknownApiError());
  formError.value = mapped._form ?? null;
}

async function completeSignedIn() {
  await authStore.refreshUser();
  postAuthEvent({ type: 'completed', flow: store.flow, email: store.email });
  close();
  await router.push(localePath('start'));
}

// Briefly hold the "Code verified…" notice so it registers before a flow that
// otherwise completes and closes/redirects instantly.
function showVerifiedNotice() {
  verified.value = true;
  return new Promise(resolve => setTimeout(resolve, VERIFIED_NOTICE_MS));
}

async function submitVerify() {
  await verifyEmail($http, { email: store.email, code: code.value });
  await showVerifiedNotice();
  await completeSignedIn();
}

async function submitChangeEmail() {
  await completeEmailChange($http, { email: store.email, code: code.value });
  await showVerifiedNotice();
  await authStore.refreshUser();
  postAuthEvent({ type: 'completed', flow: store.flow, email: store.email });
  toastStore.add({ type: 'success', text: t('change_email_success') });
  close();
}

// reset-password email step: send the reset request, then move to code entry.
// The endpoint intentionally succeeds even for unknown emails (no enumeration),
// so we advance whenever the request itself doesn't error.
async function submitEmailRequest() {
  if (submitting.value) { return; }
  const email = emailModel.value.trim();
  if (!email) {
    formError.value = t('email_required');
    return;
  }
  submitting.value = true;
  formError.value = null;
  try {
    await beginPasswordReset($http, { email });
    store.email = email;
    requestSent.value = true;
    focusCode();
  }
  catch (err) {
    setError(err);
  }
  finally {
    submitting.value = false;
  }
}

async function validateResetCode() {
  const valid = await validatePasswordResetCode($http, { email: store.email, code: code.value });
  if (!valid) {
    formError.value = t('code_invalid');
    code.value = '';
    focusCode();
    return;
  }
  verified.value = true;
  nextTick(() => passwordInput.value?.focus());
}

async function submitCode() {
  if (submitting.value || code.value.length !== CODE_LENGTH) { return; }
  submitting.value = true;
  formError.value = null;
  try {
    if (store.flow === 'verify-email') { await submitVerify(); }
    else if (store.flow === 'change-email') { await submitChangeEmail(); }
    else { await validateResetCode(); }
  }
  catch (err) {
    setError(err);
    code.value = '';
    focusCode();
  }
  finally {
    submitting.value = false;
  }
}

async function submitResetComplete() {
  if (submitting.value) { return; }
  formError.value = null;
  if (newPassword.value !== confirmNewPassword.value) {
    formError.value = t('passwords_must_match');
    return;
  }
  submitting.value = true;
  try {
    await completePasswordReset($http, {
      email: store.email,
      code: code.value,
      newPassword: newPassword.value,
    });
    await completeSignedIn();
  }
  catch (err) {
    setError(err);
  }
  finally {
    submitting.value = false;
  }
}

function close() {
  store.close();
  resetLocalState();
}

// Auto-submit as soon as a full code is entered (code step only).
watch(code, (value) => {
  if (value.length === CODE_LENGTH && !submitting.value && !verified.value && store.isOpen) {
    submitCode();
  }
});

// Reset and focus whenever the modal opens.
watch(() => store.isOpen, (isOpen) => {
  if (isOpen) {
    resetLocalState();
    focusInitial();
  }
});

// Re-focus the active step's input when the tab regains focus — the user has
// usually just switched to their email app to read the code.
function onWindowFocus() {
  // Registered only in onMounted (client), so `document` is always available.
  if (document.visibilityState === 'hidden') { return; }
  if (!store.isOpen || verified.value) { return; }
  focusInitial();
}

let unsubscribeAuthEvent: (() => void) | null = null;

onMounted(() => {
  // If another tab completes the same flow (e.g. by clicking the magic link),
  // reflect it here and dismiss the waiting modal.
  unsubscribeAuthEvent = onAuthEvent((event) => {
    if (!store.isOpen || event.flow !== store.flow) { return; }
    if (event.email.trim().toLowerCase() !== store.email.trim().toLowerCase()) { return; }

    if (store.flow === 'change-email') {
      authStore.refreshUser();
      toastStore.add({ type: 'success', text: t('change_email_success') });
      close();
    }
    else {
      authStore.refreshUser().then(() => {
        close();
        router.push(localePath('start'));
      });
    }
  });
  window.addEventListener('focus', onWindowFocus);
  document.addEventListener('visibilitychange', onWindowFocus);
});

onUnmounted(() => {
  unsubscribeAuthEvent?.();
  window.removeEventListener('focus', onWindowFocus);
  document.removeEventListener('visibilitychange', onWindowFocus);
});
</script>

<style scoped>
.auth-code-modal__email {
  margin-bottom: var(--mbl-space-md);
  word-break: break-all;
}
</style>
