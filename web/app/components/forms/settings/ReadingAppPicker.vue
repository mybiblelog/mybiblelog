<template>
  <div class="reading-app-picker">
    <div class="mbl-field">
      <label class="mbl-label" for="reading-app-select">{{ t('reading_app_picker.app_label') }}</label>
      <div class="mbl-control">
        <div class="mbl-select">
          <select
            id="reading-app-select"
            :value="app"
            data-testid="reading-app-select"
            :disabled="disabled"
            @change="emit('update:app', ($event.target as HTMLSelectElement).value)"
          >
            <option value="" disabled>
              {{ t('select_an_option') }}
            </option>
            <option v-for="option in appOptions" :key="option.value" :value="option.value">
              {{ option.text }}
            </option>
          </select>
        </div>
      </div>
      <p v-if="appNote" class="mbl-help" data-testid="reading-app-note">
        {{ appNote }}
      </p>
    </div>

    <div v-if="!appDefinition || appDefinition.versionMode === 'selectable'" class="mbl-field">
      <label class="mbl-label" for="reading-version-select">{{ t('reading_app_picker.version_label') }}</label>
      <div class="mbl-control">
        <div class="mbl-select">
          <select
            id="reading-version-select"
            :value="versionOffered ? version : ''"
            data-testid="reading-version-select"
            :disabled="disabled || !app"
            @change="emit('update:version', ($event.target as HTMLSelectElement).value)"
          >
            <option value="" disabled>
              {{ t('select_an_option') }}
            </option>
            <optgroup v-for="group in versionGroups" :key="group.locale" :label="group.label">
              <option v-for="option in group.options" :key="option.value" :value="option.value">
                {{ option.text }}
              </option>
            </optgroup>
          </select>
        </div>
      </div>
      <p v-if="app && version && !versionOffered" class="mbl-help mbl-help--danger" data-testid="reading-version-not-offered">
        {{ t('reading_app_picker.version_not_offered', { app: bibleAppNames[app as BibleApp], version: bibleVersionNames[version as BibleVersion] ?? version }) }}
      </p>
    </div>

    <p class="mbl-help">
      {{ t('reading_app_picker.deuterocanonical_note') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import {
  bibleApps,
  bibleAppNames,
  bibleVersionNames,
  getCurrentReadingPlatform,
  getSupportedVersions,
  isAppAvailableOnPlatform,
  isBibleAppKey,
  isVersionSupportedByApp,
  localeVersionGroups,
  resolveReadingTarget,
  type BibleApp,
  type BibleVersion,
  type LocaleCode,
} from '@mybiblelog/shared';

/**
 * Picks the reading app first, then a translation from those it offers, so
 * only pairs that open as chosen can be saved. Apps that open a single
 * edition, or take the translation from inside the app, have no translation
 * to pick: the field is hidden and the saved translation is kept as it is.
 */
const props = withDefaults(defineProps<{
  app: string;
  version: string;
  disabled?: boolean;
}>(), { disabled: false });

const emit = defineEmits<{
  'update:app': [value: string];
  'update:version': [value: string];
}>();

const { t, locale, locales } = useI18n();
const hydrated = useHydrated();

// The platform only matters for the "can't open here" notes, which wait for
// the client so the server render matches the first client render.
const platform = computed(() => (hydrated.value ? getCurrentReadingPlatform() : 'web-desktop'));

const appDefinition = computed(() => (isBibleAppKey(props.app) ? bibleApps[props.app] : null));

const versionOffered = computed(() => isVersionSupportedByApp(props.app, props.version));

function describeApp(app: BibleApp): string {
  const def = bibleApps[app];
  if (def.versionMode === 'fixed') {
    return t('reading_app_picker.fixed_edition', { edition: def.fixedEditionName });
  }
  if (def.versionMode === 'in-app') {
    return t('reading_app_picker.in_app');
  }
  return t('reading_app_picker.translation_count', { count: getSupportedVersions(app).length });
}

const appOptions = computed(() => (Object.keys(bibleApps) as BibleApp[]).map(app => ({
  value: app,
  text: `${bibleAppNames[app]} · ${describeApp(app)}${isAppAvailableOnPlatform(app, 'web-desktop') ? '' : ` · ${t('reading_app_picker.mobile_only')}`}`,
})));

const appNote = computed(() => {
  if (!isBibleAppKey(props.app)) { return ''; }
  const def = bibleApps[props.app];
  const name = bibleAppNames[props.app];
  const notes: string[] = [];
  if (def.versionMode === 'fixed') {
    notes.push(t('reading_app_picker.fixed_note', { app: name, edition: def.fixedEditionName }));
  }
  if (def.versionMode === 'in-app') {
    notes.push(t('reading_app_picker.in_app_note', { app: name }));
  }
  if (!isAppAvailableOnPlatform(props.app, platform.value)) {
    const substitute = resolveReadingTarget(props.app, props.version || undefined, platform.value).app;
    notes.push(t('reading_app_picker.opens_elsewhere_here', { app: name, substitute: bibleAppNames[substitute] }));
  }
  return notes.join(' ');
});

const versionGroups = computed(() => {
  const offered = new Set<string>(isBibleAppKey(props.app) ? getSupportedVersions(props.app) : []);
  const localeNames = new Map((locales.value as Array<{ code: LocaleCode; name: string }>).map(l => [l.code, l.name]));
  return (Object.keys(localeVersionGroups) as LocaleCode[])
    .sort((a, b) => Number(b === locale.value) - Number(a === locale.value))
    .map(localeCode => ({
      locale: localeCode,
      label: localeNames.get(localeCode) ?? localeCode,
      options: localeVersionGroups[localeCode]
        .filter(value => offered.has(value))
        .map(value => ({ value, text: bibleVersionNames[value as BibleVersion] })),
    }))
    .filter(group => group.options.length > 0);
});
</script>

<style scoped>
select {
  max-width: 65vw;
}
</style>

<i18n lang="json">
{
  "en": {
    "select_an_option": "Select an Option",
    "reading_app_picker": {
      "app_label": "Open passages in",
      "version_label": "Translation",
      "translation_count": "{count} translations",
      "fixed_edition": "{edition} only",
      "in_app": "translation chosen in the app",
      "mobile_only": "phones and tablets",
      "fixed_note": "{app} always opens the {edition}.",
      "in_app_note": "{app} opens the translation you choose inside the app.",
      "opens_elsewhere_here": "{app} can't open on this device, so links here open {substitute} instead.",
      "version_not_offered": "{app} doesn't offer {version}. Choose another translation, or another app.",
      "deuterocanonical_note": "Deuterocanonical books open in an edition that includes them, whatever translation you choose."
    }
  },
  "de": {
    "select_an_option": "Eine Option auswählen",
    "reading_app_picker": {
      "app_label": "Bibelstellen öffnen in",
      "version_label": "Übersetzung",
      "translation_count": "{count} Übersetzungen",
      "fixed_edition": "nur {edition}",
      "in_app": "Übersetzung wird in der App gewählt",
      "mobile_only": "Smartphones und Tablets",
      "fixed_note": "{app} öffnet immer die {edition}.",
      "in_app_note": "{app} öffnet die Übersetzung, die Sie in der App wählen.",
      "opens_elsewhere_here": "{app} kann auf diesem Gerät nicht geöffnet werden, daher öffnen Links hier stattdessen {substitute}.",
      "version_not_offered": "{app} bietet {version} nicht an. Wählen Sie eine andere Übersetzung oder eine andere App.",
      "deuterocanonical_note": "Deuterokanonische Bücher öffnen sich in einer Ausgabe, die sie enthält, unabhängig von der gewählten Übersetzung."
    }
  },
  "es": {
    "select_an_option": "Seleccionar una opción",
    "reading_app_picker": {
      "app_label": "Abrir pasajes en",
      "version_label": "Traducción",
      "translation_count": "{count} traducciones",
      "fixed_edition": "solo {edition}",
      "in_app": "traducción elegida en la aplicación",
      "mobile_only": "teléfonos y tabletas",
      "fixed_note": "{app} siempre abre la {edition}.",
      "in_app_note": "{app} abre la traducción que elija dentro de la aplicación.",
      "opens_elsewhere_here": "{app} no se puede abrir en este dispositivo, así que los enlaces aquí abren {substitute}.",
      "version_not_offered": "{app} no ofrece {version}. Elija otra traducción u otra aplicación.",
      "deuterocanonical_note": "Los libros deuterocanónicos se abren en una edición que los incluye, sea cual sea la traducción que elija."
    }
  },
  "fr": {
    "select_an_option": "Sélectionner une option",
    "reading_app_picker": {
      "app_label": "Ouvrir les passages dans",
      "version_label": "Traduction",
      "translation_count": "{count} traductions",
      "fixed_edition": "{edition} uniquement",
      "in_app": "traduction choisie dans l'application",
      "mobile_only": "téléphones et tablettes",
      "fixed_note": "{app} ouvre toujours la {edition}.",
      "in_app_note": "{app} ouvre la traduction que vous choisissez dans l'application.",
      "opens_elsewhere_here": "{app} ne peut pas s'ouvrir sur cet appareil, les liens ouvrent donc {substitute} ici.",
      "version_not_offered": "{app} ne propose pas {version}. Choisissez une autre traduction ou une autre application.",
      "deuterocanonical_note": "Les livres deutérocanoniques s'ouvrent dans une édition qui les contient, quelle que soit la traduction choisie."
    }
  },
  "ko": {
    "select_an_option": "옵션 선택",
    "reading_app_picker": {
      "app_label": "구절을 열 곳",
      "version_label": "번역본",
      "translation_count": "번역본 {count}개",
      "fixed_edition": "{edition}만",
      "in_app": "앱에서 번역본 선택",
      "mobile_only": "휴대폰 및 태블릿",
      "fixed_note": "{app}은(는) 항상 {edition}을(를) 엽니다.",
      "in_app_note": "{app}은(는) 앱 안에서 선택한 번역본을 엽니다.",
      "opens_elsewhere_here": "이 기기에서는 {app}을(를) 열 수 없어, 여기서는 링크가 {substitute}을(를) 엽니다.",
      "version_not_offered": "{app}에서는 {version}을(를) 제공하지 않습니다. 다른 번역본이나 다른 앱을 선택하세요.",
      "deuterocanonical_note": "제2경전은 선택한 번역본과 관계없이 해당 책이 포함된 판본으로 열립니다."
    }
  },
  "pt": {
    "select_an_option": "Selecionar uma Opção",
    "reading_app_picker": {
      "app_label": "Abrir passagens em",
      "version_label": "Tradução",
      "translation_count": "{count} traduções",
      "fixed_edition": "somente {edition}",
      "in_app": "tradução escolhida no aplicativo",
      "mobile_only": "celulares e tablets",
      "fixed_note": "{app} sempre abre a {edition}.",
      "in_app_note": "{app} abre a tradução que você escolher dentro do aplicativo.",
      "opens_elsewhere_here": "{app} não pode ser aberto neste dispositivo, então os links aqui abrem {substitute}.",
      "version_not_offered": "{app} não oferece {version}. Escolha outra tradução ou outro aplicativo.",
      "deuterocanonical_note": "Os livros deuterocanônicos abrem em uma edição que os inclui, seja qual for a tradução escolhida."
    }
  },
  "uk": {
    "select_an_option": "Вибрати опцію",
    "reading_app_picker": {
      "app_label": "Відкривати уривки в",
      "version_label": "Переклад",
      "translation_count": "перекладів: {count}",
      "fixed_edition": "лише {edition}",
      "in_app": "переклад обирається в застосунку",
      "mobile_only": "телефони та планшети",
      "fixed_note": "{app} завжди відкриває {edition}.",
      "in_app_note": "{app} відкриває переклад, обраний у самому застосунку.",
      "opens_elsewhere_here": "{app} не відкривається на цьому пристрої, тому посилання тут відкривають {substitute}.",
      "version_not_offered": "{app} не пропонує {version}. Оберіть інший переклад або інший застосунок.",
      "deuterocanonical_note": "Девтероканонічні книги відкриваються у виданні, що їх містить, незалежно від обраного перекладу."
    }
  }
}
</i18n>
