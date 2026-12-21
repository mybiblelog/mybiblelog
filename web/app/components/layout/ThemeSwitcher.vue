<template>
  <div class="theme-switcher" :class="variant === 'drawer' ? 'theme-switcher--drawer' : 'theme-switcher--toolbar'">
    <button
      v-if="variant === 'toolbar'"
      type="button"
      class="theme-switcher__toolbar-btn"
      :aria-label="toolbarAriaLabel"
      data-testid="theme-switcher-toolbar-btn"
      @click="modalOpen = true"
    >
      <span class="theme-switcher__toolbar-icon" aria-hidden="true">
        <SvgSunIcon v-if="themeStore.mode === 'light'" width="20px" height="20px" />
        <SvgMoonIcon v-else-if="themeStore.mode === 'dark'" width="20px" height="20px" />
        <SvgComputerIcon v-else width="20px" height="20px" />
      </span>
    </button>
    <button
      v-else
      type="button"
      class="theme-switcher__drawer-btn"
      data-testid="theme-switcher-drawer-btn"
      @click="modalOpen = true"
    >
      <span class="theme-switcher__drawer-leading">
        <span class="theme-switcher__drawer-icon" aria-hidden="true">
          <SvgSunIcon v-if="themeStore.mode === 'light'" width="20px" height="20px" />
          <SvgMoonIcon v-else-if="themeStore.mode === 'dark'" width="20px" height="20px" />
          <SvgComputerIcon v-else width="20px" height="20px" />
        </span>
        <span class="theme-switcher__drawer-label">{{ t('theme') }}</span>
      </span>
      <span class="theme-switcher__drawer-value">{{ currentModeLabelLong }}</span>
    </button>
    <PopupsAppModal :open="modalOpen" :title="t('choose_theme')" @close="modalOpen = false">
      <template #content>
        <div class="theme-switcher-modal">
          <button
            v-for="option in options"
            :key="option.value"
            type="button"
            class="theme-switcher-modal__btn"
            :class="{ 'theme-switcher-modal__btn--active': option.value === themeStore.mode }"
            @click="setMode(option.value)"
          >
            {{ option.label }}
          </button>
        </div>
      </template>
    </PopupsAppModal>
  </div>
</template>

<script setup lang="ts">
import { useThemeStore } from '~/stores/theme';
import type { ThemeMode } from '~/stores/theme';

withDefaults(defineProps<{ variant?: 'toolbar' | 'drawer' }>(), {
  variant: 'toolbar',
});

const { t } = useI18n();
const themeStore = useThemeStore();
const modalOpen = ref(false);

const options = computed(() => [
  { value: 'light' as ThemeMode, label: t('light') },
  { value: 'dark' as ThemeMode, label: t('dark') },
  { value: 'system' as ThemeMode, label: t('system') },
]);

const currentModeLabelLong = computed(() => {
  const found = options.value.find(o => o.value === themeStore.mode);
  return found ? found.label : t('system');
});

const toolbarAriaLabel = computed(() => `${currentModeLabelLong.value}. ${t('choose_theme')}`);

const setMode = (mode: ThemeMode) => {
  themeStore.setMode(mode);
  modalOpen.value = false;
};
</script>

<style scoped>
.theme-switcher--toolbar {
  display: inline-flex;
  align-items: center;
}

.theme-switcher__toolbar-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2.75rem;
  height: 2.75rem;
  padding: 0 var(--mbl-space-sm);
  border: none;
  border-radius: var(--mbl-radius-md);
  background: transparent;
  color: var(--mbl-text-strong);
  line-height: 0;
  cursor: pointer;
  transition: var(--transition-hover);
}

.theme-switcher__toolbar-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.theme-switcher__toolbar-btn:hover {
  background: var(--mbl-bg-hover-light);
}

.theme-switcher__toolbar-btn:active {
  background: var(--mbl-bg-hover-strong);
}

.theme-switcher__toolbar-btn:focus {
  outline: none;
}

.theme-switcher__toolbar-btn:focus-visible {
  outline: 2px solid var(--secondary-color);
  outline-offset: 2px;
}

.theme-switcher--drawer {
  display: block;
  width: 100%;
}

.theme-switcher__drawer-btn {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: var(--mbl-space-sm);
  padding: var(--mbl-space-sm) var(--mbl-space-md);
  margin: 0;
  border: 1px solid var(--neutral-200);
  border-radius: var(--mbl-radius-lg);
  background: var(--mbl-bg);
  font-size: 1rem;
  font-family: inherit;
  color: var(--mbl-text-strong);
  text-align: left;
  cursor: pointer;
}

.theme-switcher__drawer-btn:hover {
  background: var(--neutral-150);
}

.theme-switcher__drawer-btn:focus {
  outline: none;
}

.theme-switcher__drawer-btn:focus-visible {
  outline: 2px solid var(--secondary-color);
  outline-offset: 2px;
}

.theme-switcher__drawer-leading {
  display: inline-flex;
  align-items: center;
  gap: var(--mbl-space-xs);
  min-width: 0;
}

.theme-switcher__drawer-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  line-height: 0;
  color: inherit;
}

.theme-switcher__drawer-value {
  color: var(--mbl-text-muted);
  font-size: 0.875rem;
}

.theme-switcher-modal {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--mbl-space-xs);
}

.theme-switcher-modal__btn {
  min-height: 2.5rem;
  padding: var(--mbl-space-xs) var(--mbl-space-sm);
  border: 1px solid var(--neutral-200);
  border-radius: var(--mbl-radius-md);
  background: var(--mbl-bg);
  font-size: 0.9375rem;
  font-family: inherit;
  color: var(--mbl-text-strong);
  cursor: pointer;
}

.theme-switcher-modal__btn:hover {
  background: var(--neutral-150);
  border-color: var(--neutral-300);
}

.theme-switcher-modal__btn--active {
  border-color: var(--secondary-color);
  box-shadow: var(--mbl-ring-selected);
}

.theme-switcher-modal__btn:focus {
  outline: none;
}

.theme-switcher-modal__btn:focus-visible {
  outline: 2px solid var(--secondary-color);
  outline-offset: 2px;
}
</style>

<i18n lang="json">
{
  "en": {
    "theme": "Theme",
    "choose_theme": "Choose Theme",
    "light": "Light",
    "dark": "Dark",
    "system": "System"
  },
  "de": {
    "theme": "Design",
    "choose_theme": "Design wählen",
    "light": "Hell",
    "dark": "Dunkel",
    "system": "System"
  },
  "es": {
    "theme": "Tema",
    "choose_theme": "Elegir tema",
    "light": "Claro",
    "dark": "Oscuro",
    "system": "Sistema"
  },
  "fr": {
    "theme": "Thème",
    "choose_theme": "Choisir le thème",
    "light": "Clair",
    "dark": "Sombre",
    "system": "Système"
  },
  "ko": {
    "theme": "테마",
    "choose_theme": "테마 선택",
    "light": "라이트",
    "dark": "다크",
    "system": "시스템"
  },
  "pt": {
    "theme": "Tema",
    "choose_theme": "Escolher tema",
    "light": "Claro",
    "dark": "Escuro",
    "system": "Sistema"
  },
  "uk": {
    "theme": "Тема",
    "choose_theme": "Вибрати тему",
    "light": "Світла",
    "dark": "Темна",
    "system": "Системна"
  }
}
</i18n>
