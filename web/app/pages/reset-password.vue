<template>
  <main>
    <div class="content-column">
      <h1 class="mbl-title">
        {{ t('reset_password') }}
      </h1>
      <template v-if="passwordResetCodeValid">
        <div class="mbl-content">
          <p>{{ t('once_you_set_a_new_password_you_will_be_automatically_logged_in') }}</p>
        </div>
        <form @submit.prevent="submitChangePassword">
          <div v-if="errors._form" class="mbl-help mbl-help--danger">
            {{ $terr(errors._form) }}
          </div>
          <div class="mbl-field">
            <label class="mbl-label" for="newPassword">{{ ta('new_password') }}</label>
            <div class="mbl-control">
              <input id="newPassword" v-model="newPassword" class="mbl-input" type="password" name="newPassword" autocomplete="new-password">
            </div>
            <div v-if="errors.newPassword" class="mbl-help mbl-help--danger">
              {{ $terr(errors.newPassword) }}
            </div>
          </div>
          <div class="mbl-field">
            <label class="mbl-label" for="confirmNewPassword">{{ ta('confirm_new_password') }}</label>
            <div class="mbl-control">
              <input id="confirmNewPassword" v-model="confirmNewPassword" class="mbl-input" type="password" name="confirmNewPassword" autocomplete="new-password">
            </div>
            <div v-if="errors.confirmNewPassword" class="mbl-help mbl-help--danger">
              {{ $terr(errors.confirmNewPassword) }}
            </div>
          </div>
          <button class="mbl-button mbl-button--primary" :disabled="!mounted || submitting">
            {{ tc('actions.submit') }}
          </button>
        </form>
      </template>
      <template v-else-if="checkedCode">
        <div class="mbl-content">
          <p>{{ t('this_password_reset_link_is_expired') }}</p>
          <p>{{ t('you_can_send_a_new_password_reset_email_from_the_sign_in_page') }}</p>
        </div>
        <NuxtLink class="mbl-button" :to="localePath('login')">
          {{ ta('sign_in') }}
        </NuxtLink>
      </template>
    </div>
  </main>
</template>

<script setup lang="ts">
import { completePasswordReset, validatePasswordResetCode, ApiError, UnknownApiError, type ApiErrorDetail, mapFormErrors } from '@mybiblelog/shared';
import { useAuthStore } from '~/stores/auth';
import { postAuthEvent } from '~/composables/auth-channel';

definePageMeta({ middleware: ['auth'], auth: 'guest' });

const { t } = useTranslation('auth', { keyPrefix: 'resetPasswordPage' });
const { t: ta } = useTranslation('auth');
const { t: tc } = useTranslation('common');
useHead({ title: () => t('reset_password'), meta: [{ name: 'robots', content: 'noindex' }] });

const localePath = useLocalePath();
const router = useRouter();
const authStore = useAuthStore();
const { $http, $terr } = useNuxtApp();

const passwordResetCode = ref<string | null>(null);
const passwordResetEmail = ref<string | null>(null);
const passwordResetCodeValid = ref(true);
const checkedCode = ref(false);
const newPassword = ref('');
const confirmNewPassword = ref('');
const errors = ref<Record<string, string | ApiErrorDetail>>({});
const mounted = ref(false);
const submitting = ref(false);
onMounted(() => { mounted.value = true; });

onMounted(async () => {
  const params = new URL(window.location.href).searchParams;
  const code = params.get('code');
  const email = params.get('email');
  if (!code || !email) {
    await router.push(localePath('login'));
    return;
  }
  passwordResetCode.value = code;
  passwordResetEmail.value = email;

  try {
    passwordResetCodeValid.value = await validatePasswordResetCode($http, { email, code });
  }
  catch {
    passwordResetCodeValid.value = false;
  }
  finally {
    checkedCode.value = true;
  }
});

const submitChangePassword = async () => {
  if (submitting.value) { return; }
  submitting.value = true;
  errors.value = {};

  if (confirmNewPassword.value !== newPassword.value) {
    errors.value = { confirmNewPassword: ta('passwords_must_match') };
    submitting.value = false;
    return;
  }

  try {
    await completePasswordReset($http, {
      email: passwordResetEmail.value ?? '',
      code: passwordResetCode.value ?? '',
      newPassword: newPassword.value,
    });
    await authStore.refreshUser();
    postAuthEvent({ type: 'completed', flow: 'reset-password', email: passwordResetEmail.value ?? '' });
    await router.push(localePath('start'));
  }
  catch (err) {
    errors.value = err instanceof ApiError ? mapFormErrors(err) : mapFormErrors(new UnknownApiError());
  }
  finally {
    submitting.value = false;
  }
};
</script>
