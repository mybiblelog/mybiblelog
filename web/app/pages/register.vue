<template>
  <main>
    <div class="content-column">
      <div class="mbl-level">
        <div class="mbl-level-left">
          <h1 class="mbl-title">
            {{ ta('sign_up') }}
          </h1>
        </div>
        <div class="mbl-level-right">
          <NuxtLink :to="localePath('login')">
            {{ t('have_an_account') }}
          </NuxtLink>
        </div>
      </div>
      <template v-if="formSubmitted">
        <div class="mbl-content">
          <p>{{ t('registration_submitted') }}</p>
        </div>
      </template>
      <template v-else>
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
              <input v-model="password" class="mbl-input" type="password" autocomplete="new-password" :placeholder="tc('form.password')" :class="{ 'mbl-input--danger': errors.password }">
              <p v-if="errors.password" class="mbl-help mbl-help--danger">
                {{ $terr(errors.password) }}
              </p>
            </div>
          </div>
          <button :disabled="!mounted || submitting" class="mbl-button mbl-button--primary">
            {{ ta('sign_up') }}
          </button>
        </form>
      </template>
      <div class="mbl-flex google-login-button-container">
        <google-login-button v-if="googleOauth2Url" :google-oauth2-url="googleOauth2Url" />
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
import GoogleLoginButton from '~/components/forms/GoogleLoginButton.vue';
import { register, ApiError, UnknownApiError, type ApiErrorDetail, mapFormErrors } from '@mybiblelog/shared';
import { useAuthStore } from '~/stores/auth';
import { useAuthCodeStore } from '~/stores/auth-code';

definePageMeta({ middleware: ['auth'], auth: 'guest' });

const { t, locale } = useTranslation('auth', { keyPrefix: 'registerPage' });
const { t: tc } = useTranslation('common');
const { t: ta } = useTranslation('auth');
useHead({ title: () => ta('sign_up'), meta: [{ name: 'robots', content: 'noindex' }] });

const localePath = useLocalePath();
const router = useRouter();
const authStore = useAuthStore();
const authCodeStore = useAuthCodeStore();
const config = useRuntimeConfig();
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
const formSubmitted = ref(false);
const mounted = ref(false);
const submitting = ref(false);
onMounted(() => { mounted.value = true; });

const onSubmit = async () => {
  if (submitting.value) { return; }
  submitting.value = true;
  email.value = email.value.trim();
  try {
    await register($http, { email: email.value, password: password.value, locale: locale.value });
  }
  catch (err) {
    errors.value = (err instanceof ApiError ? mapFormErrors(err) : null) ?? mapFormErrors(new UnknownApiError());
    return;
  }
  finally {
    submitting.value = false;
  }

  formSubmitted.value = true;

  if (!config.public.requireEmailVerification) {
    try {
      await authStore.login({ email: email.value, password: password.value });
    }
    catch (error) {
      errors.value = error instanceof ApiError ? mapFormErrors(error) : mapFormErrors(new UnknownApiError());
      return;
    }
    await router.push(localePath('start'));
    return;
  }

  // Verification required: open the code modal (the emailed link still works too).
  authCodeStore.open({ flow: 'verify-email', email: email.value });
};
</script>

<style scoped>
.google-login-button-container {
  margin-top: var(--mbl-space-xl);
}
</style>
