<template>
  <div>
    <h2 class="mbl-title mbl-title--4">
      {{ ta('change_email') }}
    </h2>
    <template v-if="checkingForEmailChangeRequest">
      <div class="mbl-content">
        <p>{{ t('checking_current_email_settings') }}</p>
      </div>
    </template>
    <template v-else-if="currentChangeEmailRequest">
      <div class="mbl-content">
        <p>
          {{ t('your_current_email_is') }}
          <br>
          <strong>{{ authStore.user?.email }}</strong>
        </p>
        <p>
          {{ t('your_requested_email_is') }}
          <br>
          <strong>{{ currentChangeEmailRequest.newEmail }}</strong>
        </p>
        <p>{{ t('check_your_new_email') }}</p>
        <p>{{ t('you_can_cancel') }}</p>
        <button class="mbl-button mbl-button--danger" :disabled="!mounted || formBusy" @click="cancelChangeEmailRequest">
          {{ t('cancel_request') }}
        </button>
      </div>
    </template>
    <template v-else-if="!authStore.user?.hasLocalAccount">
      <div class="mbl-content">
        <p>{{ t('no_password_message') }}</p>
        <p>{{ t('must_set_password') }}</p>
      </div>
      <form @submit.prevent="submitSetPassword">
        <div v-if="setPasswordErrors._form" class="mbl-help mbl-help--danger">
          {{ $terr(setPasswordErrors._form) }}
        </div>
        <div class="mbl-field">
          <label class="mbl-label" for="setPasswordPassword">{{ ta('new_password') }}</label>
          <div class="mbl-control">
            <input
              id="setPasswordPassword"
              v-model="setPasswordModel.password"
              class="mbl-input"
              type="password"
              name="setPasswordPassword"
              autocomplete="new-password"
              :disabled="!mounted"
            >
          </div>
          <div v-if="setPasswordErrors.password" class="mbl-help mbl-help--danger">
            {{ $terr(setPasswordErrors.password) }}
          </div>
        </div>
        <div class="mbl-field">
          <label class="mbl-label" for="setPasswordConfirmPassword">{{ t('confirm_new_password') }}</label>
          <div class="mbl-control">
            <input
              id="setPasswordConfirmPassword"
              v-model="setPasswordModel.confirmPassword"
              class="mbl-input"
              type="password"
              name="setPasswordConfirmPassword"
              autocomplete="new-password"
              :disabled="!mounted"
            >
          </div>
          <div v-if="setPasswordErrors.confirmPassword" class="mbl-help mbl-help--danger">
            {{ $terr(setPasswordErrors.confirmPassword) }}
          </div>
        </div>
        <div class="mbl-field">
          <div class="mbl-control">
            <button class="mbl-button mbl-button--primary" type="submit" :disabled="!mounted || formBusy">
              {{ t('set_password') }}
            </button>
          </div>
        </div>
      </form>
    </template>
    <template v-else>
      <div class="mbl-content">
        <p>{{ t('enter_new_email') }}</p>
        <p>{{ t('you_will_receive_an_email') }}</p>
      </div>
      <form @submit.prevent="submitChangeEmail">
        <div v-if="changeEmailErrors._form" class="mbl-help mbl-help--danger">
          {{ $terr(changeEmailErrors._form) }}
        </div>
        <div class="mbl-field">
          <label class="mbl-label" for="newEmail">{{ t('new_email') }}</label>
          <div class="mbl-control">
            <input
              id="newEmail"
              v-model="changeEmailModel.newEmail"
              class="mbl-input"
              type="email"
              name="newEmail"
              autocomplete="email"
              autocapitalize="off"
              spellcheck="false"
              :disabled="!mounted"
            >
          </div>
          <div v-if="changeEmailErrors.newEmail" class="mbl-help mbl-help--danger">
            {{ $terr(changeEmailErrors.newEmail) }}
          </div>
        </div>
        <div class="mbl-field">
          <label class="mbl-label" for="password">{{ ta('current_password') }}</label>
          <div class="mbl-control">
            <input
              id="password"
              v-model="changeEmailModel.password"
              class="mbl-input"
              type="password"
              name="password"
              autocomplete="current-password"
              :disabled="!mounted"
            >
          </div>
          <div v-if="changeEmailErrors.password" class="mbl-help mbl-help--danger">
            {{ $terr(changeEmailErrors.password) }}
          </div>
        </div>
        <div class="mbl-field">
          <div class="mbl-control">
            <button class="mbl-button mbl-button--primary" type="submit" :disabled="!mounted || formBusy">
              {{ ta('change_email') }}
            </button>
          </div>
        </div>
      </form>
    </template>
  </div>
</template>

<script setup lang="ts">
import { beginEmailChange, ApiError, UnknownApiError, mapFormErrors, type ApiErrorDetail } from '@mybiblelog/shared';
import { useDialogStore } from '~/stores/dialog';
import { useToastStore } from '~/stores/toast';
import { useAuthStore } from '~/stores/auth';
import { useAuthCodeStore } from '~/stores/auth-code';

definePageMeta({ middleware: ['auth'] });

const { t } = useTranslation('settings', { keyPrefix: 'settingsEmailPage' });
const { t: ta } = useTranslation('auth');
useHead({ title: () => ta('change_email'), meta: [{ name: 'robots', content: 'noindex' }] });

const mounted = ref(false);
onMounted(() => { mounted.value = true; });

const authStore = useAuthStore();
const dialogStore = useDialogStore();
const toastStore = useToastStore();
const authCodeStore = useAuthCodeStore();
const { $http, $terr } = useNuxtApp();

type ChangeEmailRequest = { newEmail: string; expires: number };

const formBusy = ref(false);
const changeEmailModel = reactive({ password: '', newEmail: '' });
const changeEmailErrors = reactive<Record<string, string | ApiErrorDetail>>({ _form: '', password: '', newEmail: '' });
const setPasswordModel = reactive({ password: '', confirmPassword: '' });
const setPasswordErrors = reactive<Record<string, string | ApiErrorDetail>>({ _form: '', password: '', confirmPassword: '' });

const checkingForEmailChangeRequest = ref(true);
const currentChangeEmailRequest = ref<ChangeEmailRequest | null>(null);

function resetChangeEmailErrors() {
  Object.assign(changeEmailErrors, { _form: '', password: '', newEmail: '' });
}

function resetSetPasswordErrors() {
  Object.assign(setPasswordErrors, { _form: '', password: '', confirmPassword: '' });
}

let checkChangeEmailRequestInFlight = false;

async function checkChangeEmailRequestState() {
  if (checkChangeEmailRequestInFlight) { return; }
  checkChangeEmailRequestInFlight = true;
  try {
    const { data } = await $http.get<ChangeEmailRequest | null>('/api/auth/change-email');
    currentChangeEmailRequest.value = data?.newEmail ? data : null;
  }
  catch {
    currentChangeEmailRequest.value = null;
  }
  finally {
    checkingForEmailChangeRequest.value = false;
    checkChangeEmailRequestInFlight = false;
  }
}

onMounted(() => {
  checkChangeEmailRequestState();
  window.addEventListener('focus', checkChangeEmailRequestState);
});
onUnmounted(() => {
  window.removeEventListener('focus', checkChangeEmailRequestState);
});

// When the code modal closes (the change completed, or the user dismissed it),
// re-fetch so the now-stale "in progress" request info reflects reality instead
// of waiting for the next window-focus.
watch(() => authCodeStore.isOpen, (isOpen, wasOpen) => {
  if (wasOpen && !isOpen) { checkChangeEmailRequestState(); }
});

async function submitChangeEmail() {
  if (formBusy.value) { return; }
  formBusy.value = true;
  resetChangeEmailErrors();

  const { password, newEmail } = changeEmailModel;

  if (!password.length) {
    changeEmailErrors.password = t('enter_your_current_password');
    formBusy.value = false;
    return;
  }

  try {
    await beginEmailChange($http, { password, newEmail });
    changeEmailModel.password = '';
    changeEmailModel.newEmail = '';
    resetChangeEmailErrors();
    // Open the code modal to finish the change (the emailed link still works too).
    // `email` stays the current address (the completion endpoint is keyed on it),
    // while `sentToEmail` is the new address the code was actually delivered to.
    authCodeStore.open({
      flow: 'change-email',
      email: authStore.user?.email ?? '',
      sentToEmail: newEmail,
    });
  }
  catch (err) {
    Object.assign(changeEmailErrors, mapFormErrors(err instanceof ApiError ? err : new UnknownApiError()));
  }
  finally {
    formBusy.value = false;
    await checkChangeEmailRequestState();
  }
}

async function submitSetPassword() {
  if (formBusy.value) { return; }
  formBusy.value = true;
  resetSetPasswordErrors();

  const { password, confirmPassword } = setPasswordModel;

  if (!password.length) {
    setPasswordErrors.password = t('please_enter_a_password');
    formBusy.value = false;
    return;
  }

  if (password !== confirmPassword) {
    setPasswordErrors.confirmPassword = ta('passwords_must_match');
    formBusy.value = false;
    return;
  }

  try {
    await $http.post('/api/auth/password/set', { password, confirmPassword });
    setPasswordModel.password = '';
    setPasswordModel.confirmPassword = '';
    await authStore.refreshUser();
  }
  catch (err) {
    Object.assign(setPasswordErrors, mapFormErrors(err instanceof ApiError ? err : new UnknownApiError()));
  }
  finally {
    formBusy.value = false;
  }
}

async function cancelChangeEmailRequest() {
  if (formBusy.value) { return; }
  formBusy.value = true;
  try {
    const { data } = await $http.delete<boolean>('/api/auth/change-email');
    if (data === true) {
      currentChangeEmailRequest.value = null;
      await dialogStore.alert({ message: t('your_request_was_cancelled') });
    }
    else {
      toastStore.add({ type: 'error', text: t('unable_to_cancel_request') });
    }
  }
  catch {
    toastStore.add({ type: 'error', text: t('something_went_wrong') });
  }
  finally {
    formBusy.value = false;
  }
}
</script>

<style scoped>
p {
  margin-bottom: var(--mbl-space-md);
}
</style>
