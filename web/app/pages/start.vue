<template>
  <main>
    <div class="content-column">
      <!-- Progress Indicator -->
      <div class="progress-indicator">
        <pill-progress-bar :current-step="progressTab + 1" :total-steps="totalSteps" />
      </div>

      <!-- Welcome -->
      <welcome-step
        v-if="progressTab === 0"
        :button-text="t('start_page.welcome.button')"
        @next="handleNext"
      />

      <!-- Canon selection (chosen first, as it changes the total verse count) -->
      <canon-selection-form
        v-if="progressTab === 1"
        :initial-value="userSettings.includeDeuterocanonical"
        :next-button-text="t('start_page.save_and_continue')"
        :previous-button-text="tc('actions.back')"
        :show-toast="false"
        @next="handleNext"
        @previous="handlePrevious"
      />

      <!-- Daily Verse Count Goal -->
      <daily-verse-count-goal-form
        v-if="progressTab === 2"
        :initial-value="userSettings.dailyVerseCountGoal"
        :next-button-text="t('start_page.save_and_continue')"
        :previous-button-text="tc('actions.back')"
        :show-toast="false"
        @next="handleNext"
        @previous="handlePrevious"
      />

      <!-- Preferred Bible Version and App -->
      <preferred-bible-version-form
        v-if="progressTab === 3"
        :initial-value="userSettings.preferredBibleVersion"
        :initial-bible-app="userSettings.preferredBibleApp"
        :next-button-text="t('start_page.save_and_finish')"
        :previous-button-text="tc('actions.back')"
        :show-toast="false"
        @next="handleNext"
        @previous="handlePrevious"
      />
    </div>

    <!-- Get Started Modal -->
    <get-started-modal :is-visible="showGetStartedModal" @close="closeGetStartedModal" />
  </main>
</template>

<script setup lang="ts">
import WelcomeStep from '~/components/forms/settings/WelcomeStep.vue';
import CanonSelectionForm from '~/components/forms/settings/CanonSelectionForm.vue';
import DailyVerseCountGoalForm from '~/components/forms/settings/DailyVerseCountGoalForm.vue';
import PreferredBibleVersionForm from '~/components/forms/settings/PreferredBibleVersionForm.vue';
import GetStartedModal from '~/components/popups/GetStartedModal.vue';
import PillProgressBar from '~/components/ui/PillProgressBar.vue';
import { useUserSettingsStore } from '~/stores/user-settings';

definePageMeta({ middleware: ['auth', 'start-redirect'] });

const { t } = useTranslation('settings', { keyPrefix: 'startPage' });
const { t: ts } = useTranslation('settings');
const { t: tc } = useTranslation('common');
useHead({ title: () => ts('welcome_title') });

const userSettingsStore = useUserSettingsStore();
const userSettings = computed(() => userSettingsStore.settings);

// 0: Welcome, 1: Canon, 2: Daily Verse Count Goal, 3: Preferred Bible Version and App
const progressTab = ref(0);
const totalSteps = 4;
const showGetStartedModal = ref(false);

onMounted(() => {
  userSettingsStore.loadSettings();
});

function handleNext() {
  if (progressTab.value === totalSteps - 1) {
    showGetStartedModal.value = true;
  }
  else if (progressTab.value < totalSteps - 1) {
    progressTab.value += 1;
  }
}

function handlePrevious() {
  if (progressTab.value > 0) {
    progressTab.value -= 1;
  }
}

function closeGetStartedModal() {
  showGetStartedModal.value = false;
}
</script>

<style scoped>
.progress-indicator {
  margin-bottom: var(--mbl-space-2xl);
}
</style>
