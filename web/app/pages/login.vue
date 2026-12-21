<template>
  <main>
    <div class="content-column">
      <div class="mbl-level">
        <div class="mbl-level-left">
          <h1 class="mbl-title">
            {{ ta('sign_in') }}
          </h1>
        </div>
        <div class="mbl-level-right">
          <NuxtLink :to="localePath('register')">
            {{ t('need_an_account') }}
          </NuxtLink>
        </div>
      </div>
      <div v-if="route.query.reason === 'session_expired'" class="mbl-notification mbl-notification--warning">
        {{ t('session_expired') }}
      </div>
      <div v-if="errors._form" class="mbl-help mbl-help--danger">
        {{ $terr(errors._form) }}
      </div>
      <resend-verification-email
        v-if="showResendVerification"
        :email="email || ''"
      />
      <form novalidate @submit.prevent="onSubmit">
        <div class="mbl-field">
          <label class="mbl-label">{{ tc('form.email') }}</label>
          <div class="mbl-control">
            <input v-model="email" class="mbl-input" type="email" autocomplete="email" autocapitalize="off" spellcheck="false" :placeholder="tc('form.email')" :class="{ 'mbl-input--danger': errors.email }">
          </div>
          <p v-if="errors.email" class="mbl-help mbl-help--danger">
            {{ $terr(errors.email) }}
          </p>
        </div>
        <div class="mbl-field">
          <label class="mbl-label">{{ tc('form.password') }}</label>
          <div class="mbl-control">
            <input v-model="password" class="mbl-input" type="password" autocomplete="current-password" :placeholder="tc('form.password')" :class="{ 'mbl-input--danger': errors.password }">
            <p v-if="errors.password" class="mbl-help mbl-help--danger">
              {{ $terr(errors.password) }}
            </p>
          </div>
        </div>
        <div class="mbl-button-group">
          <button :disabled="!mounted || submitting" class="mbl-button mbl-button--primary">
            {{ ta('sign_in') }}
          </button>
          <button
            :disabled="!mounted || submitting"
            class="mbl-button"
            :class="{ 'mbl-button--text': !failedLoginAttempt, 'mbl-button--primary': failedLoginAttempt }"
            @click.prevent="openPasswordReset"
          >
            {{ t('forgot_your_password') }}
          </button>
        </div>
      </form>
      <div class="mbl-flex google-login-button-container">
        <google-login-button v-if="googleOauth2Url" :google-oauth2-url="googleOauth2Url" />
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
import GoogleLoginButton from '~/components/forms/GoogleLoginButton.vue';
import ResendVerificationEmail from '~/components/ui/ResendVerificationEmail.vue';
import { ApiError, UnknownApiError, type ApiErrorDetail, mapFormErrors } from '@mybiblelog/shared';
import { localStore } from '~/helpers/app-storage';
import { useAuthStore } from '~/stores/auth';
import { useAuthCodeStore } from '~/stores/auth-code';

definePageMeta({ middleware: ['auth'], auth: 'guest' });

const { t, locale } = useTranslation('auth', { keyPrefix: 'loginPage' });
const { t: ta } = useTranslation('auth');
const { t: tc } = useTranslation('common');

useHead({ title: () => ta('sign_in'), meta: [{ name: 'robots', content: 'noindex' }] });
const localePath = useLocalePath();
const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const authCodeStore = useAuthCodeStore();
const { $http, $terr } = useNuxtApp();

// Fetch once on the server and transfer via the Nuxt payload so the client reuses
// the same result. A plain top-level `await $http.get()` would re-run on hydration
// and mint a fresh OAuth `state`, causing a hydration mismatch on the button href.
const { data: googleOauth2Url } = await useAsyncData('google-oauth2-url', async () => {
  try {
    const { data } = await $http.get<{ url: string }>('/api/auth/oauth2/google/url');
    return data?.url ?? null;
  }
  catch {
    // non-fatal: button simply won't render
    return null;
  }
});

// Read DOM values BEFORE Vue's hydration overwrites them, so refs are initialized
// with any values a test runner (Playwright) may have set pre-hydration.
let preFillEmail = '';
let preFillPassword = '';
if (import.meta.client) {
  const form = document.querySelector('form');
  preFillEmail = (form?.querySelector('input[type="email"]') as HTMLInputElement | null)?.value ?? '';
  preFillPassword = (form?.querySelector('input[type="password"]') as HTMLInputElement | null)?.value ?? '';
}

const email = ref(preFillEmail);
const password = ref(preFillPassword);
const errors = ref<Record<string, string | ApiErrorDetail>>({});
const failedLoginAttempt = ref(false);
const mounted = ref(false);
const submitting = ref(false);
onMounted(() => { mounted.value = true; });

const showResendVerification = computed(() => {
  const formError = errors.value._form;
  return typeof formError === 'object' && formError?.code === 'verify_email';
});

// Persist the user's locale for the Google OAuth flow
if (import.meta.client) {
  watch(locale, (val) => { localStore.set('loginLanguage', val); }, { immediate: true });
}

const onSubmit = async () => {
  if (submitting.value) { return; }
  submitting.value = true;
  try {
    await authStore.login({ email: email.value, password: password.value });
  }
  catch (error) {
    errors.value = error instanceof ApiError ? mapFormErrors(error) : mapFormErrors(new UnknownApiError());
    failedLoginAttempt.value = true;
    return;
  }
  finally {
    submitting.value = false;
  }
  await router.push(localePath('start'));
};

const openPasswordReset = () => {
  // The reset modal owns the whole flow (email → code → new password). Hand it
  // whatever's already typed in the login form so its email step is pre-filled;
  // the login page stays intact underneath rather than being replaced.
  authCodeStore.open({ flow: 'reset-password', email: email.value });
};
</script>

<style scoped>
.google-login-button-container {
  margin-top: var(--mbl-space-xl);
}
</style>
