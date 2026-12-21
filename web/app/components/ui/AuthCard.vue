<template>
  <div class="auth-card mbl-card">
    <div class="mbl-card__content">
      <h1 class="mbl-title auth-card__title">
        {{ title }}
      </h1>
      <slot name="notices" />
      <template v-if="googleOauth2Url">
        <div class="auth-card__google">
          <google-login-button :google-oauth2-url="googleOauth2Url" />
        </div>
        <div class="auth-card__divider" role="separator">
          <span>{{ t('or') }}</span>
        </div>
      </template>
      <slot />
      <p v-if="$slots.footer" class="auth-card__footer">
        <slot name="footer" />
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import GoogleLoginButton from '~/components/forms/GoogleLoginButton.vue';

defineProps<{ title: string, googleOauth2Url?: string | null }>();

const { t } = useI18n();
</script>

<style scoped>
.auth-card {
  margin: 0 auto;
  max-width: 26rem;
}

.auth-card__title {
  text-align: center;
}

.auth-card__google {
  display: flex;
  justify-content: center;
}

.auth-card__divider {
  align-items: center;
  color: var(--mbl-text-muted);
  display: flex;
  font-size: 0.875rem;
  gap: var(--mbl-space-sm);
  margin: var(--mbl-space-lg) 0;
}

.auth-card__divider::before,
.auth-card__divider::after {
  border-top: 1px solid var(--mbl-border);
  content: '';
  flex: 1;
}

.auth-card :deep(.auth-card__submit) {
  width: 100%;
}

.auth-card__footer {
  margin-top: var(--mbl-space-lg);
  text-align: center;
}

/* On phones the page gutter already frames the form; a card inside it wastes width. */
@media screen and (max-width: 549px) {
  .auth-card {
    background-color: transparent;
    box-shadow: none;
    margin-top: var(--mbl-space-lg);
  }

  .auth-card .mbl-card__content {
    padding: 0;
  }
}
</style>

<i18n lang="json">
{
  "en": { "or": "or" },
  "de": { "or": "oder" },
  "es": { "or": "o" },
  "fr": { "or": "ou" },
  "ko": { "or": "또는" },
  "pt": { "or": "ou" },
  "uk": { "or": "або" }
}
</i18n>
