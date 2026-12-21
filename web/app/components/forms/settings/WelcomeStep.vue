<template>
  <div>
    <h2 class="mbl-title mbl-title--5">
      {{ ts('welcome_title') }}
    </h2>
    <div class="mbl-content">
      <p>
        {{ t('start_page.welcome.description') }}
      </p>
    </div>
    <div class="mbl-field">
      <div class="mbl-control">
        <button class="mbl-button mbl-button--primary" data-testid="welcome-next" @click="handleNext">
          {{ buttonText }}
        </button>
      </div>
    </div>
    <div class="mbl-field">
      <div class="mbl-control">
        <button class="mbl-button" data-testid="welcome-skip" @click="handleSkip">
          {{ t('start_page.welcome.skip_personalization') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useUserSettingsStore } from '~/stores/user-settings';

withDefaults(defineProps<{ buttonText?: string }>(), { buttonText: 'Next' });

const emit = defineEmits<{ next: [] }>();

const { t } = useTranslation('settings', { keyPrefix: 'welcomeStep' });
const { t: ts } = useTranslation('settings');
const localePath = useLocalePath();
const router = useRouter();

function handleNext() {
  emit('next');
}

async function handleSkip() {
  const success = await useUserSettingsStore().updateSettings({ startPage: 'today' });
  if (success) {
    await router.push(localePath('today'));
  }
}
</script>
