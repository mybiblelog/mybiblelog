<template>
  <div class="resend-verification-email">
    <template v-if="lastResult === 'sent'">
      <article class="mbl-message mbl-message--success">
        <div class="mbl-message__body">
          {{ t('verification_email_sent') }}
        </div>
      </article>
    </template>
    <template v-else>
      <div class="mbl-button-group">
        <button
          class="mbl-button"
          :class="{ 'mbl-button--primary': canResend, 'mbl-button--static': !canResend }"
          :disabled="!canResend"
          @click.prevent="onResend"
        >
          {{ t('resend_verification_email') }}
        </button>
      </div>
      <p v-if="lastResult === 'error'" class="mbl-help mbl-help--danger">
        {{ t('verification_email_failed') }}
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { resendVerificationEmail } from '@mybiblelog/shared';
import { ApiError, UnknownApiError } from '~/helpers/api-error';

const props = withDefaults(defineProps<{
  email: string;
  initialSecondsUntilCanRetry?: number;
}>(), { initialSecondsUntilCanRetry: 0 });

const { $http } = useNuxtApp();
const { t, locale: i18nLocale } = useComponentI18n('components/ui/ResendVerificationEmail');

const secondsRemaining = ref(0);
const loading = ref(false);
const lastResult = ref<'sent' | 'error' | null>(null);
let timerId: ReturnType<typeof setInterval> | null = null;

const normalizedEmail = computed(() => String(props.email || '').trim().toLowerCase());
const canResend = computed(() => !loading.value && secondsRemaining.value <= 0 && Boolean(normalizedEmail.value));

function clearTimer() {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
}

function startCountdown(seconds: number) {
  clearTimer();
  secondsRemaining.value = Math.max(0, Number(seconds) || 0);
  if (secondsRemaining.value <= 0) { return; }
  timerId = setInterval(() => {
    if (secondsRemaining.value <= 1) {
      secondsRemaining.value = 0;
      lastResult.value = null;
      clearTimer();
    }
    else {
      secondsRemaining.value -= 1;
    }
  }, 1000);
}

onMounted(() => {
  if (props.initialSecondsUntilCanRetry > 0) {
    startCountdown(props.initialSecondsUntilCanRetry);
  }
});

onBeforeUnmount(() => clearTimer());

async function onResend() {
  if (!canResend.value) { return; }
  loading.value = true;
  lastResult.value = null;
  try {
    const { success, secondsUntilCanRetry } = await resendVerificationEmail(
      $http,
      { email: normalizedEmail.value, locale: i18nLocale.value },
    );
    startCountdown(secondsUntilCanRetry);
    lastResult.value = success ? 'sent' : null;
  }
  catch (err) {
    const error = err instanceof ApiError ? err : new UnknownApiError();
    // eslint-disable-next-line no-console
    console.error('Failed to resend verification email', error);
    lastResult.value = 'error';
  }
  finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.resend-verification-email {
  margin: var(--mbl-space-md) 0;
}
</style>
