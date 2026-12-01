<template>
  <div>
    <h2 class="mbl-title mbl-title--5">
      {{ t('start_page.get_started.title') }}
    </h2>
    <div class="mbl-content">
      <p>
        {{ t('start_page.get_started.description') }}
      </p>
    </div>
    <div class="mbl-field">
      <div class="mbl-control mbl-button-group">
        <button class="mbl-button mbl-button--primary mbl-button--lg" data-testid="get-started-go" @click="handleGetStarted">
          {{ t('start_page.get_started.button') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useUserSettingsStore } from '~/stores/user-settings';

withDefaults(defineProps<{ previousButtonText?: string }>(), { previousButtonText: 'Back' });

const { t } = useComponentI18n('components/forms/settings/GetStartedStep');
const localePath = useLocalePath();
const router = useRouter();

async function handleGetStarted() {
  await useUserSettingsStore().updateSettings({ startPage: 'today' });
  await router.push(localePath('today'));
}
</script>
