<template>
  <div>
    <h2 class="mbl-title mbl-title--4">
      {{ t('reading') }}
    </h2>
    <h3 class="mbl-title mbl-title--5">
      {{ t('canon.title') }}
    </h3>
    <div class="mbl-field mbl-field--addons">
      <div class="mbl-control">
        <div class="mbl-select">
          <select v-model="form.canon" data-testid="settings-canon-select" :disabled="!hydrated">
            <option value="common">
              {{ t('canon.option.common') }}
            </option>
            <option value="deuterocanonical">
              {{ t('canon.option.deuterocanonical') }}
            </option>
          </select>
        </div>
      </div>
      <div class="mbl-control">
        <button class="mbl-button mbl-button--primary" data-testid="settings-canon-save" :disabled="!hydrated || saving" @click="saveCanon">
          {{ t('save') }}
        </button>
      </div>
    </div>
    <div v-if="canonError" class="mbl-help mbl-help--danger">
      {{ canonError }}
    </div>
    <p>{{ t('canon.info.1') }}</p>
    <hr>
    <h3 class="mbl-title mbl-title--5">
      {{ t('daily_verse_count_goal.title') }}
    </h3>
    <div class="mbl-field mbl-field--addons">
      <div class="mbl-control">
        <input
          v-model.number="form.dailyVerseCountGoal"
          class="mbl-input"
          type="number"
          min="1"
          max="1111"
          data-testid="settings-daily-goal-input"
          :disabled="!hydrated"
        >
      </div>
      <div class="mbl-control">
        <button class="mbl-button mbl-button--primary" data-testid="settings-daily-goal-save" :disabled="!hydrated || saving" @click="saveDailyVerseCountGoal">
          {{ t('save') }}
        </button>
      </div>
    </div>
    <div v-if="dailyVerseCountGoalError" class="mbl-help mbl-help--danger">
      {{ dailyVerseCountGoalError }}
    </div>
    <p>{{ t('daily_verse_count_goal.info.1') }}</p>
    <p>{{ t('daily_verse_count_goal.info.2', { dailyVerseCountGoal: form.dailyVerseCountGoal || 0, bibleReadingDays }) }}</p>
    <p>{{ t('daily_verse_count_goal.info.3') }}</p>
    <hr>
    <h3 class="mbl-title mbl-title--5">
      {{ t('look_back_date.title') }}
    </h3>
    <div v-if="showEarlyEntriesAlert" class="mbl-message mbl-message--info">
      <div class="mbl-message__body">
        {{ t('look_back_date.early_entries_alert', { date: displayDate(earliestLogEntryDate ?? '', locale) }) }}
      </div>
    </div>
    <div class="mbl-field mbl-field--addons">
      <div class="mbl-control">
        <input
          v-model="form.lookBackDate"
          class="mbl-input"
          type="date"
          data-testid="settings-look-back-date-input"
          :disabled="!hydrated"
        >
      </div>
      <div class="mbl-control">
        <button class="mbl-button mbl-button--primary" data-testid="settings-look-back-date-save" :disabled="!hydrated || saving" @click="saveLookBackDate">
          {{ t('save') }}
        </button>
      </div>
    </div>
    <div v-if="lookBackDateError" class="mbl-help mbl-help--danger">
      {{ lookBackDateError }}
    </div>
    <p>
      {{ t('look_back_date.info.1') }}
      {{ t('look_back_date.info.2') }}
      {{ t('look_back_date.info.3') }}
    </p>
    <p>{{ t('look_back_date.info.4') }}</p>
    <p>{{ t('look_back_date.info.5') }}</p>
    <hr>
    <h3 class="mbl-title mbl-title--5">
      {{ t('preferred_bible_version.title') }}
    </h3>
    <div class="mbl-field mbl-field--addons">
      <div class="mbl-control">
        <div class="mbl-select">
          <select v-model="form.preferredBibleVersion" data-testid="settings-bible-version-select" :disabled="!hydrated">
            <option value="" disabled>
              {{ t('select_an_option') }}
            </option>
            <optgroup v-for="group in groupedBibleVersionOptions" :key="group.locale" :label="group.label">
              <option v-for="option in group.options" :key="option.value" :value="option.value">
                {{ option.text }}
              </option>
            </optgroup>
          </select>
        </div>
      </div>
      <div class="mbl-control">
        <button class="mbl-button mbl-button--primary" data-testid="settings-bible-version-save" :disabled="!hydrated || saving" @click="savePreferredBibleVersion">
          {{ t('save') }}
        </button>
      </div>
    </div>
    <div v-if="preferredBibleVersionError" class="mbl-help mbl-help--danger">
      {{ preferredBibleVersionError }}
    </div>
    <p>{{ t('preferred_bible_version.info.1') }}</p>
    <hr>
    <h3 class="mbl-title mbl-title--5">
      {{ t('preferred_bible_app.title') }}
    </h3>
    <div class="mbl-field mbl-field--addons">
      <div class="mbl-control">
        <div class="mbl-select">
          <select v-model="form.preferredBibleApp" data-testid="settings-bible-app-select" :disabled="!hydrated">
            <option value="" disabled>
              {{ t('select_an_option') }}
            </option>
            <option v-for="option in bibleAppOptions" :key="option.value" :value="option.value">
              {{ option.text }}
            </option>
          </select>
        </div>
      </div>
      <div class="mbl-control">
        <button class="mbl-button mbl-button--primary" data-testid="settings-bible-app-save" :disabled="!hydrated || saving" @click="savePreferredBibleApp">
          {{ t('save') }}
        </button>
      </div>
    </div>
    <div v-if="preferredBibleAppError" class="mbl-help mbl-help--danger">
      {{ preferredBibleAppError }}
    </div>
    <p>{{ t('preferred_bible_app.info.1') }}</p>
    <div class="mbl-message">
      <div class="mbl-message__body">
        {{ t('preferred_bible_app.callout.1') }}
        {{ t('preferred_bible_app.callout.2') }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { LocaleCode } from '@mybiblelog/shared';
import { Bible, bibleVersionNames, bibleAppOptions, localeVersionGroups, displayDate } from '@mybiblelog/shared';
import { useUserSettingsStore } from '~/stores/user-settings';
import { useLogEntriesStore } from '~/stores/log-entries';

definePageMeta({ middleware: ['auth'] });
useHead({ meta: [{ name: 'robots', content: 'noindex' }] });

const hydrated = useHydrated();
const saving = ref(false);

const { t, locale, locales } = useI18n();
const userSettingsStore = useUserSettingsStore();
const logEntriesStore = useLogEntriesStore();

const settings = computed(() => userSettingsStore.settings);

type Canon = 'common' | 'deuterocanonical';
const toCanon = (includeDeuterocanonical: boolean): Canon =>
  includeDeuterocanonical ? 'deuterocanonical' : 'common';

const form = reactive({
  dailyVerseCountGoal: settings.value.dailyVerseCountGoal,
  lookBackDate: settings.value.lookBackDate,
  preferredBibleVersion: settings.value.preferredBibleVersion,
  preferredBibleApp: settings.value.preferredBibleApp,
  canon: toCanon(settings.value.includeDeuterocanonical) as Canon,
});

watch(settings, (s) => {
  form.dailyVerseCountGoal = s.dailyVerseCountGoal;
  form.lookBackDate = s.lookBackDate;
  form.preferredBibleVersion = s.preferredBibleVersion;
  form.preferredBibleApp = s.preferredBibleApp;
  form.canon = toCanon(s.includeDeuterocanonical);
}, { immediate: true });

const groupedBibleVersionOptions = computed(() => {
  const localeNames = new Map((locales.value as Array<{ code: LocaleCode; name: string }>).map(l => [l.code, l.name]));
  const localeCodes = Object.keys(localeVersionGroups) as LocaleCode[];

  return [...localeCodes]
    .sort((a, b) => {
      if (a === locale.value) { return -1; }
      if (b === locale.value) { return 1; }
      return 0;
    })
    .map(localeCode => ({
      locale: localeCode,
      label: localeNames.get(localeCode) ?? localeCode,
      options: localeVersionGroups[localeCode].map(value => ({ value, text: bibleVersionNames[value as keyof typeof bibleVersionNames] })),
    }));
});

const bibleReadingDays = computed(() => {
  if (!form.dailyVerseCountGoal) { return '?'; }
  const totalVerses = Bible.getTotalVerseCount(form.canon === 'deuterocanonical');
  return Math.ceil(totalVerses / form.dailyVerseCountGoal);
});

const earliestLogEntryDate = computed(() => {
  const entries = logEntriesStore.logEntries;
  if (!entries.length) { return null; }
  return entries.reduce((min, e) => (e.date < min ? e.date : min), entries[0]!.date);
});

const showEarlyEntriesAlert = computed(() => {
  const lookBackDate = settings.value.lookBackDate;
  return Boolean(earliestLogEntryDate.value && lookBackDate && earliestLogEntryDate.value < lookBackDate);
});

const { error: dailyVerseCountGoalError, submit: saveDailyVerseCountGoal } = useSettingsWizardStep({
  saving,
  save: () => userSettingsStore.updateSettings({ dailyVerseCountGoal: form.dailyVerseCountGoal }),
  successMessage: () => t('messaging.daily_verse_count_goal_saved_successfully'),
  errorMessage: () => t('messaging.unable_to_save_daily_verse_count_goal'),
});

const { error: canonError, submit: saveCanon } = useSettingsWizardStep({
  saving,
  save: () => userSettingsStore.updateSettings({ includeDeuterocanonical: form.canon === 'deuterocanonical' }),
  successMessage: () => t('messaging.canon_saved_successfully'),
  errorMessage: () => t('messaging.unable_to_save_canon'),
});

const { error: lookBackDateError, submit: saveLookBackDate } = useSettingsWizardStep({
  saving,
  save: () => userSettingsStore.updateSettings({ lookBackDate: form.lookBackDate }),
  successMessage: () => t('messaging.look_back_date_saved_successfully'),
  errorMessage: () => t('messaging.unable_to_save_look_back_date'),
});

const { error: preferredBibleVersionError, submit: savePreferredBibleVersion } = useSettingsWizardStep({
  saving,
  save: () => userSettingsStore.updateSettings({ preferredBibleVersion: form.preferredBibleVersion as never }),
  successMessage: () => t('messaging.preferred_bible_version_saved_successfully'),
  errorMessage: () => t('messaging.unable_to_save_preferred_bible_version'),
});

const { error: preferredBibleAppError, submit: savePreferredBibleApp } = useSettingsWizardStep({
  saving,
  save: () => userSettingsStore.updateSettings({ preferredBibleApp: form.preferredBibleApp as never }),
  successMessage: () => t('messaging.preferred_bible_app_saved_successfully'),
  errorMessage: () => t('messaging.unable_to_save_preferred_bible_app'),
});
</script>

<style scoped>
p {
  margin-bottom: var(--mbl-space-md);
}

select {
  max-width: 65vw;
}
</style>

<i18n lang="json">
{
  "en": {
    "reading": "Reading",
    "save": "Save",
    "select_an_option": "Select an Option",
    "canon": {
      "title": "Canon",
      "option": {
        "common": "The 66 common books",
        "deuterocanonical": "Include deuterocanonical books"
      },
      "info": {
        "1": "Choose which books to track. Deuterocanonical books are added among the Old Testament books, following the Catholic canonical order, and are counted in your reading progress."
      }
    },
    "daily_verse_count_goal": {
      "title": "Daily Verse Count Goal",
      "info": {
        "1": "This is the number of verses you want to read each day.",
        "2": "If you read {dailyVerseCountGoal} verses a day, you will read the whole Bible in {bibleReadingDays} days.",
        "3": "It counts all your reading, including reading for goals and plans."
      }
    },
    "look_back_date": {
      "title": "Tracker Start Date",
      "early_entries_alert": "Your earliest log entry is on {date}. Log entries before your Tracker Start Date are not counted in your progress.",
      "info": {
        "1": "My Bible Log will ignore your log entries before this date when counting your progress.",
        "2": "Log entries before this date still exist, and can be viewed and updated at any time.",
        "3": "This allows you to restart your Bible reading progress at any time.",
        "4": "For example, if you just read the entire Bible once, you can set your Tracker Start Date to today to start reading it again.",
        "5": "Reading goals and plans count from their own start dates and aren't affected by this setting."
      }
    },
    "preferred_bible_version": {
      "title": "Preferred Bible Version",
      "info": {
        "1": "External reading links will open this Bible translation in your preferred reading app."
      }
    },
    "preferred_bible_app": {
      "title": "Preferred Bible App",
      "info": {
        "1": "External reading links will open this website or app."
      },
      "callout": {
        "1": "This setting is saved on this device rather than on your account.",
        "2": "This means you can use different apps or websites for different devices."
      }
    },
    "messaging": {
      "canon_saved_successfully": "Canon saved successfully.",
      "unable_to_save_canon": "Unable to save.",
      "daily_verse_count_goal_saved_successfully": "Daily verse count goal saved successfully.",
      "unable_to_save_daily_verse_count_goal": "Unable to save. Please enter a number between 1 and 1111.",
      "look_back_date_saved_successfully": "Tracker start date saved successfully.",
      "unable_to_save_look_back_date": "Unable to save. Please enter a date no later than tomorrow.",
      "preferred_bible_version_saved_successfully": "Preferred Bible version saved successfully.",
      "unable_to_save_preferred_bible_version": "Unable to save.",
      "preferred_bible_app_saved_successfully": "Preferred Bible app saved successfully for this device.",
      "unable_to_save_preferred_bible_app": "Unable to save."
    }
  },
  "de": {
    "reading": "Lesen",
    "save": "Speichern",
    "select_an_option": "Eine Option auswählen",
    "canon": {
      "title": "Kanon",
      "option": {
        "common": "Die 66 gemeinsamen Bücher",
        "deuterocanonical": "Deuterokanonische Bücher einschließen"
      },
      "info": {
        "1": "Wählen Sie, welche Bücher verfolgt werden. Deuterokanonische Bücher werden gemäß der katholischen kanonischen Reihenfolge zwischen die Bücher des Alten Testaments eingefügt und in Ihrem Lesefortschritt gezählt."
      }
    },
    "daily_verse_count_goal": {
      "title": "Tägliche Verszahl Ziel",
      "info": {
        "1": "Dies ist die Anzahl der Versetze, die Sie jeden Tag lesen möchten.",
        "2": "Wenn Sie {dailyVerseCountGoal} Versetze jeden Tag lesen, lesen Sie die ganze Bibel in {bibleReadingDays} Tagen.",
        "3": "Er zählt Ihre gesamte Lektüre, auch die für Leseziele und Lesepläne."
      }
    },
    "look_back_date": {
      "title": "Tracker-Startdatum",
      "early_entries_alert": "Ihr frühester Journaleintrag ist vom {date}. Einträge vor Ihrem Tracker-Startdatum werden nicht in Ihrem Fortschritt gezählt.",
      "info": {
        "1": "My Bible Log wird Ihre Einträge im Journal vor diesem Datum nicht beim Berechnen Ihres Fortschritts berücksichtigen.",
        "2": "Einträge im Journal vor diesem Datum existieren weiterhin und können jederzeit angesehen und aktualisiert werden.",
        "3": "Dies ermöglicht es Ihnen, Ihren Bibel-Lesefortschritt jederzeit neu zu starten.",
        "4": "Wenn Sie beispielsweise gerade die ganze Bibel einmal gelesen haben, können Sie Ihr Tracker-Startdatum auf heute setzen, um sie erneut zu lesen.",
        "5": "Leseziele und Lesepläne zählen ab ihrem eigenen Startdatum und sind von dieser Einstellung nicht betroffen."
      }
    },
    "preferred_bible_version": {
      "title": "Bibelversion bevorzugt",
      "info": {
        "1": "Externe Leselinks öffnen diese Bibelübersetzung in Ihrer bevorzugten Lese-App."
      }
    },
    "preferred_bible_app": {
      "title": "Bibel-App bevorzugt",
      "info": {
        "1": "Externe Leselinks öffnen diese Website oder App."
      },
      "callout": {
        "1": "Diese Einstellung wird auf diesem Gerät gespeichert, anstatt auf Ihrem Konto.",
        "2": "Dies bedeutet, dass Sie für verschiedene Geräte verschiedene Apps oder Websites verwenden können."
      }
    },
    "messaging": {
      "canon_saved_successfully": "Kanon erfolgreich gespeichert.",
      "unable_to_save_canon": "Nicht gespeichert.",
      "daily_verse_count_goal_saved_successfully": "Tägliche Verszahl Ziel erfolgreich gespeichert.",
      "unable_to_save_daily_verse_count_goal": "Nicht gespeichert. Bitte geben Sie eine Zahl zwischen 1 und 1111 ein.",
      "look_back_date_saved_successfully": "Tracker-Startdatum erfolgreich gespeichert.",
      "unable_to_save_look_back_date": "Nicht gespeichert. Bitte geben Sie ein Datum nicht später als morgen ein.",
      "preferred_bible_version_saved_successfully": "Bibelversion bevorzugt erfolgreich gespeichert.",
      "unable_to_save_preferred_bible_version": "Nicht gespeichert.",
      "preferred_bible_app_saved_successfully": "Bibel-App bevorzugt erfolgreich für dieses Gerät gespeichert.",
      "unable_to_save_preferred_bible_app": "Nicht gespeichert."
    }
  },
  "es": {
    "reading": "Lectura",
    "save": "Guardar",
    "select_an_option": "Seleccionar una opción",
    "canon": {
      "title": "Canon",
      "option": {
        "common": "Los 66 libros comunes",
        "deuterocanonical": "Incluir libros deuterocanónicos"
      },
      "info": {
        "1": "Elija qué libros seguir. Los libros deuterocanónicos se agregan entre los libros del Antiguo Testamento, siguiendo el orden canónico católico, y se cuentan en su progreso de lectura."
      }
    },
    "daily_verse_count_goal": {
      "title": "Meta de Versículos Diarios",
      "info": {
        "1": "Este es el número de versículos que desea leer cada día.",
        "2": "Si lee {dailyVerseCountGoal} versículos al día, leerá toda la Biblia en {bibleReadingDays} días.",
        "3": "Cuenta toda tu lectura, incluida la de tus metas y planes."
      }
    },
    "look_back_date": {
      "title": "Fecha de Inicio del Rastreador",
      "early_entries_alert": "Tu entrada de registro más antigua es del {date}. Las entradas anteriores a tu Fecha de Inicio del Rastreador no se cuentan en tu progreso.",
      "info": {
        "1": "My Bible Log ignorará sus entradas de registro antes de esta fecha al contar su progreso.",
        "2": "Las entradas de registro antes de esta fecha aún existen y se pueden ver y actualizar en cualquier momento.",
        "3": "Esto le permite reiniciar su progreso de lectura de la Biblia en cualquier momento.",
        "4": "Por ejemplo, si acaba de leer toda la Biblia una vez, puede establecer su Fecha de Inicio del Rastreador para hoy para comenzar a leerla nuevamente.",
        "5": "Las metas y los planes de lectura cuentan desde sus propias fechas de inicio y no se ven afectados por este ajuste."
      }
    },
    "preferred_bible_version": {
      "title": "Versión de la Biblia Preferida",
      "info": {
        "1": "Los enlaces de lectura externos abrirán esta traducción de la Biblia en su aplicación de lectura preferida."
      }
    },
    "preferred_bible_app": {
      "title": "Aplicación de Biblia Preferida",
      "info": {
        "1": "Los enlaces de lectura externos abrirán este sitio web o aplicación."
      },
      "callout": {
        "1": "Esta configuración se guarda en este dispositivo en lugar de en su cuenta.",
        "2": "Esto significa que puede usar aplicaciones o sitios web diferentes para dispositivos diferentes."
      }
    },
    "messaging": {
      "canon_saved_successfully": "Canon guardado con éxito.",
      "unable_to_save_canon": "No se puede guardar.",
      "daily_verse_count_goal_saved_successfully": "Meta de versículos diarios guardada con éxito.",
      "unable_to_save_daily_verse_count_goal": "No se puede guardar. Por favor ingrese un número entre 1 y 1111.",
      "look_back_date_saved_successfully": "Fecha de inicio del rastreador guardada con éxito.",
      "unable_to_save_look_back_date": "No se puede guardar. Por favor ingrese una fecha no posterior a mañana.",
      "preferred_bible_version_saved_successfully": "Versión de la Biblia preferida guardada con éxito.",
      "unable_to_save_preferred_bible_version": "No se puede guardar.",
      "preferred_bible_app_saved_successfully": "Aplicación de Biblia preferida guardada con éxito para este dispositivo.",
      "unable_to_save_preferred_bible_app": "No se puede guardar."
    }
  },
  "fr": {
    "reading": "Lecture",
    "save": "Enregistrer",
    "select_an_option": "Sélectionner une option",
    "canon": {
      "title": "Canon",
      "option": {
        "common": "Les 66 livres communs",
        "deuterocanonical": "Inclure les livres deutérocanoniques"
      },
      "info": {
        "1": "Choisissez les livres à suivre. Les livres deutérocanoniques sont ajoutés parmi les livres de l'Ancien Testament, selon l'ordre canonique catholique, et sont comptés dans votre progression de lecture."
      }
    },
    "daily_verse_count_goal": {
      "title": "Objectif de nombre de versets quotidiens",
      "info": {
        "1": "Il s'agit du nombre de versets que vous souhaitez lire chaque jour.",
        "2": "Si vous lisez {dailyVerseCountGoal} versets par jour, vous lirez toute la Bible en {bibleReadingDays} jours.",
        "3": "Il compte toute votre lecture, y compris celle de vos objectifs et plans."
      }
    },
    "look_back_date": {
      "title": "Date de Début du Suivi",
      "early_entries_alert": "Votre entrée de journal la plus ancienne date du {date}. Les entrées antérieures à votre Date de Début du Suivi ne sont pas comptées dans votre progression.",
      "info": {
        "1": "My Bible Log ignorera vos entrées de journal avant cette date lors du calcul de votre progression.",
        "2": "Les entrées de journal antérieures à cette date existent toujours et peuvent être consultées et mises à jour à tout moment.",
        "3": "Cela vous permet de recommencer votre progression de lecture de la Bible à tout moment.",
        "4": "Par exemple, si vous avez lu toute la Bible une fois, vous pouvez définir votre Date de Début du Suivi à aujourd'hui pour la relire.",
        "5": "Les objectifs et plans de lecture comptent à partir de leur propre date de début et ne sont pas concernés par ce réglage."
      }
    },
    "preferred_bible_version": {
      "title": "Version de la Bible préférée",
      "info": {
        "1": "Les liens de lecture externe ouvriront cette traduction de la Bible dans votre application de lecture préférée."
      }
    },
    "preferred_bible_app": {
      "title": "Application de la Bible préférée",
      "info": {
        "1": "Les liens de lecture externe ouvriront ce site web ou cette application."
      },
      "callout": {
        "1": "Ce paramètre est enregistré sur cet appareil plutôt que sur votre compte.",
        "2": "Cela signifie que vous pouvez utiliser différentes applications ou sites web pour différents appareils."
      }
    },
    "messaging": {
      "canon_saved_successfully": "Canon enregistré avec succès.",
      "unable_to_save_canon": "Impossible d'enregistrer.",
      "daily_verse_count_goal_saved_successfully": "Objectif de nombre de versets quotidiens enregistré avec succès.",
      "unable_to_save_daily_verse_count_goal": "Impossible d'enregistrer. Veuillez entrer un nombre entre 1 et 1111.",
      "look_back_date_saved_successfully": "Date de début du suivi enregistrée avec succès.",
      "unable_to_save_look_back_date": "Impossible d'enregistrer. Veuillez saisir une date au plus tard demain.",
      "preferred_bible_version_saved_successfully": "Version préférée de la Bible enregistrée avec succès.",
      "unable_to_save_preferred_bible_version": "Impossible d'enregistrer.",
      "preferred_bible_app_saved_successfully": "Application de la Bible préférée enregistrée avec succès pour cet appareil.",
      "unable_to_save_preferred_bible_app": "Impossible d'enregistrer."
    }
  },
  "ko": {
    "reading": "읽기",
    "save": "저장",
    "select_an_option": "옵션 선택",
    "canon": {
      "title": "정경",
      "option": {
        "common": "공통 66권",
        "deuterocanonical": "제2경전 포함"
      },
      "info": {
        "1": "추적할 책을 선택하세요. 제2경전은 가톨릭 정경 순서에 따라 구약 책들 사이에 추가되며 읽기 진도에 포함됩니다."
      }
    },
    "daily_verse_count_goal": {
      "title": "일일 구절 목표",
      "info": {
        "1": "매일 읽고자 하는 구절 수입니다.",
        "2": "하루에 {dailyVerseCountGoal}절을 읽으면 {bibleReadingDays}일 만에 성경 전체를 완독할 수 있습니다.",
        "3": "목표와 계획을 위한 읽기를 포함해 모든 읽기가 포함됩니다."
      }
    },
    "look_back_date": {
      "title": "추적기 시작일",
      "early_entries_alert": "가장 오래된 기록은 {date}입니다. 추적기 시작일 이전의 기록은 진도에 포함되지 않습니다.",
      "info": {
        "1": "My Bible Log가 진도를 계산할 때 위 날짜 이전 기록을 무시합니다.",
        "2": "해당 날짜 이전 기록도 삭제되지 않으며, 언제든 조회하거나 수정할 수 있습니다.",
        "3": "이를 통해 언제든지 성경읽기 진도를 새로 시작할 수 있습니다.",
        "4": "예를 들어 성경 전체를 완독한 이후, 추적기 시작일을 오늘로 설정해 읽기를 다시 시작할 수 있습니다.",
        "5": "읽기 목표와 계획은 각자의 시작일부터 계산되며 이 설정의 영향을 받지 않습니다."
      }
    },
    "preferred_bible_version": {
      "title": "선호 성경 번역본",
      "info": {
        "1": "외부 읽기 링크를 누를 때 선택한 번역본이 선호하는 성경 앱에서 열립니다."
      }
    },
    "preferred_bible_app": {
      "title": "선호 성경 앱",
      "info": {
        "1": "외부 읽기 링크가 이 홈페이지 또는 앱에서 열립니다."
      },
      "callout": {
        "1": "이 설정은 계정이 아닌 이 기기에 저장됩니다.",
        "2": "각 기기마다 서로 다른 앱이나 웹사이트를 사용할 수 있습니다."
      }
    },
    "messaging": {
      "canon_saved_successfully": "정경이 저장되었습니다.",
      "unable_to_save_canon": "저장할 수 없습니다.",
      "daily_verse_count_goal_saved_successfully": "일일 구절 수 목표가 저장되었습니다.",
      "unable_to_save_daily_verse_count_goal": "저장할 수 없습니다. 1~1111 사이의 숫자를 입력해 주세요.",
      "look_back_date_saved_successfully": "추적기 시작일이 저장되었습니다.",
      "unable_to_save_look_back_date": "저장할 수 없습니다. 내일 안쪽의 날짜를 입력해 주세요.",
      "preferred_bible_version_saved_successfully": "선호 성경 번역본이 저장되었습니다.",
      "unable_to_save_preferred_bible_version": "저장할 수 없습니다.",
      "preferred_bible_app_saved_successfully": "선호 성경 앱이 이 기기에 저장되었습니다.",
      "unable_to_save_preferred_bible_app": "저장할 수 없습니다."
    }
  },
  "pt": {
    "reading": "Leitura",
    "save": "Salvar",
    "select_an_option": "Selecionar uma Opção",
    "canon": {
      "title": "Cânon",
      "option": {
        "common": "Os 66 livros comuns",
        "deuterocanonical": "Incluir livros deuterocanônicos"
      },
      "info": {
        "1": "Escolha quais livros acompanhar. Os livros deuterocanônicos são adicionados entre os livros do Antigo Testamento, seguindo a ordem canônica católica, e são contados no seu progresso de leitura."
      }
    },
    "daily_verse_count_goal": {
      "title": "Meta Diária de Versículos",
      "info": {
        "1": "Este é o número de versículos que deseja ler a cada dia.",
        "2": "Se você ler {dailyVerseCountGoal} versículos por dia, você lerá toda a Bíblia em {bibleReadingDays} dias.",
        "3": "Conta toda a sua leitura, incluindo a de metas e planos."
      }
    },
    "look_back_date": {
      "title": "Data de Início do Rastreador",
      "early_entries_alert": "Sua entrada de registro mais antiga é em {date}. Entradas anteriores à sua Data de Início do Rastreador não são contadas no seu progresso.",
      "info": {
        "1": "Meu registro da Bíblia ignorará suas entradas de log antes desta data ao contar seu progresso.",
        "2": "As entradas de log antes desta data ainda existem e podem ser visualizadas e atualizadas a qualquer momento.",
        "3": "Isso permite que você reinicie seu progresso na leitura da Bíblia a qualquer momento.",
        "4": "Por exemplo, se você acabou de ler a Bíblia inteira uma vez, pode definir sua Data de Início do Rastreador como hoje para começar a lê-la novamente.",
        "5": "Metas e planos de leitura contam a partir das próprias datas de início e não são afetados por esta configuração."
      }
    },
    "preferred_bible_version": {
      "title": "Versão da Bíblia Preferida",
      "info": {
        "1": "Links externos de leitura abrirão esta tradução da Bíblia em seu aplicativo de leitura preferido."
      }
    },
    "preferred_bible_app": {
      "title": "Aplicativo da Bíblia Preferido",
      "info": {
        "1": "Links externos de leitura abrirão este site ou aplicativo."
      },
      "callout": {
        "1": "Esta configuração é salva neste dispositivo em vez de em sua conta.",
        "2": "Isso significa que você pode usar aplicativos ou sites diferentes para dispositivos diferentes."
      }
    },
    "messaging": {
      "canon_saved_successfully": "Cânon salvo com sucesso.",
      "unable_to_save_canon": "Não foi possível salvar.",
      "daily_verse_count_goal_saved_successfully": "Meta de versículos diários salva com sucesso.",
      "unable_to_save_daily_verse_count_goal": "Não foi possível salvar. Por favor, insira um número entre 1 e 1111.",
      "look_back_date_saved_successfully": "Data de início do rastreador salva com sucesso.",
      "unable_to_save_look_back_date": "Não é possível salvar. Por favor, insira uma data até amanhã no máximo.",
      "preferred_bible_version_saved_successfully": "Versão preferida da Bíblia salva com sucesso.",
      "unable_to_save_preferred_bible_version": "Não é possível salvar.",
      "preferred_bible_app_saved_successfully": "Aplicativo preferido da Bíblia salvo com sucesso para este dispositivo.",
      "unable_to_save_preferred_bible_app": "Não é possível salvar."
    }
  },
  "uk": {
    "reading": "Читання",
    "save": "Зберегти",
    "select_an_option": "Вибрати опцію",
    "canon": {
      "title": "Канон",
      "option": {
        "common": "66 спільних книг",
        "deuterocanonical": "Включити второканонічні книги"
      },
      "info": {
        "1": "Виберіть, які книги відстежувати. Второканонічні книги додаються серед книг Старого Завіту за католицьким канонічним порядком та враховуються у вашому прогресі читання."
      }
    },
    "daily_verse_count_goal": {
      "title": "Мета щоденної кількості віршів",
      "info": {
        "1": "Це кількість віршів, яку ви хочете читати кожен день.",
        "2": "Якщо ви читаєте {dailyVerseCountGoal} віршів на день, ви прочитаєте всю Біблію за {bibleReadingDays} днів.",
        "3": "Враховується все ваше читання, зокрема для цілей і планів."
      }
    },
    "look_back_date": {
      "title": "Дата початку відстеження",
      "early_entries_alert": "Ваш найстаріший запис датований {date}. Записи до дати початку відстеження не враховуються у вашому прогресі.",
      "info": {
        "1": "My Bible Log ігноруватиме ваші записи до цієї дати під час обчислення вашого прогресу.",
        "2": "Записи до цієї дати все ще існують і можуть бути переглянуті та оновлені у будь-який час.",
        "3": "Це дозволяє вам перезапустити свій прогрес у читанні Біблії у будь-який момент.",
        "4": "Наприклад, якщо ви вже прочитали всю Біблію один раз, ви можете встановити свою дату початку відстеження на сьогодні, щоб почати читати її знову.",
        "5": "Цілі та плани читання рахуються від власних дат початку, і це налаштування на них не впливає."
      }
    },
    "preferred_bible_version": {
      "title": "Обрана версія Біблії",
      "info": {
        "1": "Зовнішні посилання для читання відкриватимуть цей переклад Біблії у вашому улюбленому читальному додатку."
      }
    },
    "preferred_bible_app": {
      "title": "Обрана програма для читання Біблії",
      "info": {
        "1": "Зовнішні посилання для читання відкриватимуть цей веб-сайт або додаток."
      },
      "callout": {
        "1": "Це налаштування зберігається на цьому пристрої, а не на вашому обліковому записі.",
        "2": "Це означає, що ви можете використовувати різні програми або веб-сайти для різних пристроїв."
      }
    },
    "messaging": {
      "canon_saved_successfully": "Канон успішно збережено.",
      "unable_to_save_canon": "Не вдалося зберегти.",
      "daily_verse_count_goal_saved_successfully": "Мету щоденної кількості віршів успішно збережено.",
      "unable_to_save_daily_verse_count_goal": "Не вдалося зберегти. Будь ласка, введіть число від 1 до 1111.",
      "look_back_date_saved_successfully": "Дата початку відстеження успішно збережена.",
      "unable_to_save_look_back_date": "Не вдалося зберегти. Будь ласка, введіть дату, яка не пізніше завтра.",
      "preferred_bible_version_saved_successfully": "Обрану версію Біблії успішно збережено.",
      "unable_to_save_preferred_bible_version": "Не вдалося зберегти.",
      "preferred_bible_app_saved_successfully": "Обрану програму для читання Біблії успішно збережено для цього пристрою.",
      "unable_to_save_preferred_bible_app": "Не вдалося зберегти."
    }
  }
}
</i18n>
