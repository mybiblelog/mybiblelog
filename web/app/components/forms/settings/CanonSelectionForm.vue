<template>
  <div>
    <h2 class="mbl-title mbl-title--5">
      {{ t('start_page.canon.title') }}
    </h2>
    <div class="mbl-content">
      <p>
        {{ t('start_page.canon.description') }}
      </p>
    </div>

    <div class="option-cards">
      <!-- Common canon (66 books) -->
      <div
        class="option-card"
        :class="{ 'is-selected': selectedCanon === 'common' }"
        data-testid="start-canon-common"
        @click="selectedCanon = 'common'"
      >
        <div class="option-card-radio">
          <input v-model="selectedCanon" type="radio" value="common" @click.stop>
        </div>
        <div class="option-mbl-card__content">
          <div class="option-card-title">
            {{ tb('common_books') }}
          </div>
          <div class="option-card-details">
            <p class="option-card-subtitle">
              {{ t('start_page.canon.common.description') }}
            </p>
            <div class="detail-row">
              <span class="detail-label">{{ t('start_page.canon.total_verses') }}:</span>
              <span class="detail-value">{{ commonVerseCount.toLocaleString(locale) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Full canon including deuterocanonical books -->
      <div
        class="option-card"
        :class="{ 'is-selected': selectedCanon === 'deuterocanonical' }"
        data-testid="start-canon-deuterocanonical"
        @click="selectedCanon = 'deuterocanonical'"
      >
        <div class="option-card-radio">
          <input v-model="selectedCanon" type="radio" value="deuterocanonical" @click.stop>
        </div>
        <div class="option-mbl-card__content">
          <div class="option-card-title">
            {{ tb('include_deuterocanonical') }}
          </div>
          <div class="option-card-details">
            <p class="option-card-subtitle">
              {{ t('start_page.canon.deuterocanonical.description') }}
            </p>
            <div class="detail-row">
              <span class="detail-label">{{ t('start_page.canon.total_verses') }}:</span>
              <span class="detail-value">{{ deuterocanonicalVerseCount.toLocaleString(locale) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="error" class="mbl-help mbl-help--danger">
      {{ error }}
    </div>

    <div class="mbl-content">
      <p class="mbl-help">
        {{ ts('change_hint') }}
      </p>
    </div>

    <div class="mbl-field">
      <div class="mbl-control mbl-button-group">
        <button class="mbl-button" :disabled="isSaving" @click="handlePrevious">
          {{ previousButtonText }}
        </button>
        <button class="mbl-button mbl-button--primary" data-testid="start-canon-next" :disabled="isSaving" @click="handleSubmit">
          {{ nextButtonText }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Bible } from '@mybiblelog/shared';
import { useUserSettingsStore } from '~/stores/user-settings';

type Canon = 'common' | 'deuterocanonical';

const props = withDefaults(defineProps<{
  initialValue?: boolean;
  nextButtonText?: string;
  previousButtonText?: string;
  showToast?: boolean;
}>(), {
  initialValue: false,
  nextButtonText: 'Save and Continue',
  previousButtonText: 'Back',
  showToast: true,
});

const emit = defineEmits<{
  next: [];
  previous: [];
  saved: [value: boolean];
}>();

const { t, locale } = useTranslation('settings', { keyPrefix: 'canonSelectionForm' });
const { t: tb } = useTranslation('bible');
const { t: tc } = useTranslation('common');
const { t: ts } = useTranslation('settings');

const selectedCanon = ref<Canon>(props.initialValue ? 'deuterocanonical' : 'common');

// Total verses per canon, so the reader sees how their choice changes the
// amount of Scripture their progress is measured against.
const commonVerseCount = Bible.getTotalVerseCount(false);
const deuterocanonicalVerseCount = Bible.getTotalVerseCount(true);

const { isSaving, error, submit: handleSubmit } = useSettingsWizardStep({
  save: () => useUserSettingsStore().updateSettings({
    includeDeuterocanonical: selectedCanon.value === 'deuterocanonical',
  }),
  successMessage: () => ts('messages.canon_saved'),
  errorMessage: () => tc('status.unable_to_save'),
  showToast: () => props.showToast,
  onSuccess: () => {
    emit('saved', selectedCanon.value === 'deuterocanonical');
    emit('next');
  },
});

watch(() => props.initialValue, (value) => {
  selectedCanon.value = value ? 'deuterocanonical' : 'common';
});

function handlePrevious() {
  emit('previous');
}
</script>

<style scoped>
.option-cards {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-md);
  margin-bottom: 1.5rem;
}

.option-card {
  display: flex;
  align-items: flex-start;
  border: 2px solid var(--mbl-border);
  border-radius: var(--mbl-radius-sm);
  padding: 1rem;
  cursor: pointer;
  transition: border-color 0.2s, background-color 0.2s;
}

.option-card:hover {
  border-color: var(--secondary-color);
  background-color: var(--mbl-bg-muted);
}

.option-card.is-selected {
  border-color: var(--secondary-color);
  background-color: var(--mbl-message-info-bg);
}

.option-card-radio {
  margin-right: 1rem;
  margin-top: 0.25rem;
  flex-shrink: 0;
}

.option-card-radio input[type="radio"] {
  cursor: pointer;
}

.option-mbl-card__content {
  flex: 1;
  min-width: 0;
}

.option-card-title {
  font-weight: 600;
  margin-bottom: 0.5rem;
  font-size: 1rem;
}

.option-card-subtitle {
  margin-bottom: 0.75rem;
  color: var(--mbl-text-subtle);
  font-size: 0.9rem;
}

.option-card-details {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-xs);
}

.detail-row {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-xs);
  flex-wrap: wrap;
}

.detail-label {
  font-weight: 500;
  min-width: fit-content;
}

.detail-value {
  color: var(--secondary-color);
  font-weight: 600;
}
</style>
