<template>
  <div>
    <h2 class="mbl-title mbl-title--4">
      {{ ta('change_password') }}
    </h2>
    <form @submit.prevent="submitChangePassword">
      <div v-if="errors._form" class="mbl-help mbl-help--danger">
        {{ $terr(errors._form) }}
      </div>
      <div class="mbl-field">
        <label class="mbl-label">{{ ta('current_password') }}</label>
        <div class="mbl-control">
          <input v-model="model.currentPassword" class="mbl-input" type="password" autocomplete="current-password" data-testid="password-current" :disabled="!mounted">
        </div>
        <div v-if="errors.currentPassword" class="mbl-help mbl-help--danger">
          {{ $terr(errors.currentPassword) }}
        </div>
      </div>
      <div class="mbl-field">
        <label class="mbl-label">{{ ta('new_password') }}</label>
        <div class="mbl-control">
          <input v-model="model.newPassword" class="mbl-input" type="password" autocomplete="new-password" data-testid="password-new" :disabled="!mounted">
        </div>
        <div v-if="errors.newPassword" class="mbl-help mbl-help--danger">
          {{ $terr(errors.newPassword) }}
        </div>
      </div>
      <div class="mbl-field">
        <label class="mbl-label">{{ ta('confirm_new_password') }}</label>
        <div class="mbl-control">
          <input v-model="model.confirmNewPassword" class="mbl-input" type="password" autocomplete="new-password" data-testid="password-confirm" :disabled="!mounted">
        </div>
        <div v-if="errors.confirmNewPassword" class="mbl-help mbl-help--danger">
          {{ errors.confirmNewPassword }}
        </div>
      </div>
      <div class="mbl-field">
        <div class="mbl-control">
          <button class="mbl-button mbl-button--primary" type="submit" :disabled="!mounted || busy" data-testid="password-submit">
            {{ ta('change_password') }}
          </button>
        </div>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ApiError, UnknownApiError, type ApiErrorDetail, mapFormErrors } from '@mybiblelog/shared';
import { useToastStore } from '~/stores/toast';

definePageMeta({ middleware: ['auth'] });
useHead({ meta: [{ name: 'robots', content: 'noindex' }] });

const mounted = ref(false);
onMounted(() => { mounted.value = true; });

const { t } = useTranslation('settings', { keyPrefix: 'settingsPasswordPage' });
const { t: ta } = useTranslation('auth');
const toastStore = useToastStore();

const { $http, $terr } = useNuxtApp();

const busy = ref(false);
const model = reactive({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
const errors = reactive<Record<string, string | ApiErrorDetail | null>>({
  _form: null,
  currentPassword: null,
  newPassword: null,
  confirmNewPassword: '',
});

function resetErrors() {
  errors._form = null;
  errors.currentPassword = null;
  errors.newPassword = null;
  errors.confirmNewPassword = '';
}

async function submitChangePassword() {
  if (busy.value) { return; }
  busy.value = true;
  resetErrors();

  const { currentPassword, newPassword, confirmNewPassword } = model;

  if (!currentPassword.length) {
    errors.currentPassword = { field: 'currentPassword', code: 'required' };
    busy.value = false;
    return;
  }

  if (confirmNewPassword !== newPassword) {
    errors.confirmNewPassword = ta('passwords_must_match');
    busy.value = false;
    return;
  }

  try {
    await $http.patch('/api/auth/password', { currentPassword, newPassword });
    model.currentPassword = '';
    model.newPassword = '';
    model.confirmNewPassword = '';
    toastStore.add({ type: 'success', text: t('password_changed_successfully') });
  }
  catch (err) {
    const mapped = mapFormErrors(err instanceof ApiError ? err : new UnknownApiError());
    Object.assign(errors, mapped);
  }
  finally {
    busy.value = false;
  }
}
</script>
