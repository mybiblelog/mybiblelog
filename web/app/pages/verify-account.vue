<template>
  <main>
    <div class="content-column">
      <h1 class="mbl-title">
        {{ t('title') }}
      </h1>
      <email-verification-prompt overdue />
    </div>
  </main>
</template>

<script setup lang="ts">
import { getEmailVerificationStatus } from '@mybiblelog/shared';
import EmailVerificationPrompt from '~/components/ui/EmailVerificationPrompt.vue';
import { useAuthStore } from '~/stores/auth';

definePageMeta({ middleware: ['auth'], allowUnverified: true });

const { t } = useI18n();
useHead({ title: () => t('title'), meta: [{ name: 'robots', content: 'noindex' }] });

const authStore = useAuthStore();
const localePath = useLocalePath();

// Verifying in another tab, or here, leaves nothing to gate.
watchEffect(() => {
  if (getEmailVerificationStatus(authStore.user) !== 'overdue') {
    navigateTo(localePath('start'));
  }
});
</script>

<i18n lang="json">
{
  "en": { "title": "Verify your email" },
  "de": { "title": "E-Mail bestätigen" },
  "es": { "title": "Verifica tu correo electrónico" },
  "fr": { "title": "Vérifiez votre e-mail" },
  "ko": { "title": "이메일 인증" },
  "pt": { "title": "Verifique seu e-mail" },
  "uk": { "title": "Підтвердіть електронну пошту" }
}
</i18n>
