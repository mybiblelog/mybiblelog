<template>
  <div>
    <h2 class="mbl-title mbl-title--5">
      {{ t('start_page.preferred_bible_version.title') }}
    </h2>

    <div class="mbl-box field-box">
      <reading-app-picker v-model:app="preferredBibleApp" v-model:version="preferredBibleVersion" />
    </div>

    <div v-if="error" class="mbl-help mbl-help--danger">
      {{ error }}
    </div>

    <div class="mbl-content">
      <p class="mbl-help">
        {{ t('start_page.preferred_bible_version.change_hint') }}
      </p>
    </div>

    <div class="mbl-field">
      <div class="mbl-control mbl-button-group">
        <button class="mbl-button" :disabled="isSaving" @click="handlePrevious">
          {{ previousButtonText }}
        </button>
        <button
          class="mbl-button mbl-button--primary"
          data-testid="start-bible-next"
          :disabled="isSaving || !isValid"
          @click="handleSubmit"
        >
          {{ nextButtonText }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getCurrentReadingPlatform, getDefaultBibleApp, isVersionSupportedByApp } from '@mybiblelog/shared';
import ReadingAppPicker from '~/components/forms/settings/ReadingAppPicker.vue';
import { useUserSettingsStore } from '~/stores/user-settings';

const props = withDefaults(defineProps<{
  initialValue?: string;
  initialBibleApp?: string | null;
  nextButtonText?: string;
  previousButtonText?: string;
  showToast?: boolean;
}>(), {
  initialValue: '',
  initialBibleApp: '',
  nextButtonText: 'Save and Continue',
  previousButtonText: 'Back',
  showToast: true,
});

const emit = defineEmits<{
  next: [];
  previous: [];
  saved: [value: { preferredBibleVersion: string; preferredBibleApp: string }];
}>();

const { t } = useI18n();
const hydrated = useHydrated();

const preferredBibleVersion = ref(props.initialValue || '');
const preferredBibleApp = ref(props.initialBibleApp || '');

const isValid = computed(() => isVersionSupportedByApp(preferredBibleApp.value, preferredBibleVersion.value));

const { isSaving, error, submit: handleSubmit } = useSettingsWizardStep({
  validate: () => isValid.value,
  save: () => useUserSettingsStore().updateSettings({
    preferredBibleVersion: preferredBibleVersion.value as never,
    preferredBibleApp: preferredBibleApp.value as never,
  }),
  successMessage: () => t('messaging.preferred_bible_settings_saved_successfully'),
  errorMessage: () => t('messaging.unable_to_save_preferred_bible_settings'),
  showToast: () => props.showToast,
  onSuccess: () => {
    emit('saved', { preferredBibleVersion: preferredBibleVersion.value, preferredBibleApp: preferredBibleApp.value });
    emit('next');
  },
});

watch(() => props.initialValue, (newValue) => {
  if (newValue) { preferredBibleVersion.value = newValue; }
});
watch(() => props.initialBibleApp, (newValue) => {
  if (newValue) { preferredBibleApp.value = newValue; }
});

// Suggest the app this device opens by default until the reader has chosen one.
watch(hydrated, (isHydrated) => {
  if (isHydrated && !preferredBibleApp.value) {
    preferredBibleApp.value = getDefaultBibleApp(getCurrentReadingPlatform(), preferredBibleVersion.value);
  }
}, { immediate: true });

function handlePrevious() {
  emit('previous');
}
</script>

<style scoped>
.field-box {
  margin-bottom: var(--mbl-space-xl);
}

.field-box .label {
  font-weight: normal;
  margin-bottom: var(--mbl-space-sm);
}

select {
  max-width: 65vw;
}
</style>

<i18n lang="json">
{
  "en": {
    "start_page": {
      "preferred_bible_version": {
        "title": "Bible Settings",
        "change_hint": "You can change these settings at any time."
      }
    },
    "messaging": {
      "preferred_bible_settings_saved_successfully": "Bible settings saved successfully.",
      "unable_to_save_preferred_bible_settings": "Unable to save."
    }
  },
  "de": {
    "start_page": {
      "preferred_bible_version": {
        "title": "Bibel-Einstellungen",
        "change_hint": "Sie können diese Einstellungen jederzeit ändern."
      }
    },
    "messaging": {
      "preferred_bible_settings_saved_successfully": "Bibel-Einstellungen erfolgreich gespeichert.",
      "unable_to_save_preferred_bible_settings": "Nicht gespeichert."
    }
  },
  "es": {
    "start_page": {
      "preferred_bible_version": {
        "title": "Configuración de la Biblia",
        "change_hint": "Puede cambiar esta configuración en cualquier momento."
      }
    },
    "messaging": {
      "preferred_bible_settings_saved_successfully": "Configuración de la Biblia guardada con éxito.",
      "unable_to_save_preferred_bible_settings": "No se puede guardar."
    }
  },
  "fr": {
    "start_page": {
      "preferred_bible_version": {
        "title": "Paramètres de la Bible",
        "change_hint": "Vous pouvez modifier ces paramètres à tout moment."
      }
    },
    "messaging": {
      "preferred_bible_settings_saved_successfully": "Paramètres de la Bible enregistrés avec succès.",
      "unable_to_save_preferred_bible_settings": "Impossible d'enregistrer."
    }
  },
  "ko": {
    "start_page": {
      "preferred_bible_version": {
        "title": "성경 설정",
        "change_hint": "이 설정은 언제든지 바꿀 수 있습니다."
      }
    },
    "messaging": {
      "preferred_bible_settings_saved_successfully": "성경 설정이 저장되었습니다.",
      "unable_to_save_preferred_bible_settings": "저장할 수 없습니다."
    }
  },
  "pt": {
    "start_page": {
      "preferred_bible_version": {
        "title": "Configurações da Bíblia",
        "change_hint": "Você pode alterar essas configurações a qualquer momento."
      }
    },
    "messaging": {
      "preferred_bible_settings_saved_successfully": "Configurações da Bíblia salvas com sucesso.",
      "unable_to_save_preferred_bible_settings": "Não é possível salvar."
    }
  },
  "uk": {
    "start_page": {
      "preferred_bible_version": {
        "title": "Налаштування Біблії",
        "change_hint": "Ви можете змінити ці налаштування в будь-який час."
      }
    },
    "messaging": {
      "preferred_bible_settings_saved_successfully": "Налаштування Біблії успішно збережено.",
      "unable_to_save_preferred_bible_settings": "Не вдалося зберегти."
    }
  }
}
</i18n>
