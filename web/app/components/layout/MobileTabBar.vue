<template>
  <nav
    v-if="visible"
    class="mobile-tab-bar no-print"
    :aria-label="t('sections')"
    data-testid="mobile-tab-bar"
  >
    <NuxtLink
      v-for="tab in MOBILE_TABS"
      :key="tab.key"
      class="mobile-tab-bar__tab"
      :class="{ 'mobile-tab-bar__tab--active': activeTab === tab.key }"
      :to="localePath(tab.to)"
      :aria-current="activeTab === tab.key ? 'page' : undefined"
      :data-testid="`mobile-tab-${tab.key}`"
    >
      <svg
        class="mobile-tab-bar__icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.75"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <template v-if="tab.key === 'today'">
          <rect x="3.5" y="4.5" width="17" height="16" rx="2.5" />
          <path d="M3.5 9.5h17M8 2.75v3.5M16 2.75v3.5" />
          <circle cx="12" cy="15" r="1.5" fill="currentColor" stroke="none" />
        </template>
        <template v-else-if="tab.key === 'bible'">
          <rect x="5" y="3" width="14.5" height="18" rx="2" />
          <path d="M9 3v18M14.25 7v6M11.75 9.25h5" />
        </template>
        <template v-else-if="tab.key === 'checklist'">
          <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
          <path d="M8 12.25l2.75 2.75L16.25 9.5" />
        </template>
        <template v-else-if="tab.key === 'notes'">
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5M9 13h6M9 17h4" />
        </template>
        <template v-else>
          <path d="M4 7h16M4 12h16M4 17h16" />
          <circle cx="9" cy="7" r="2" fill="var(--mbl-bg)" />
          <circle cx="15" cy="12" r="2" fill="var(--mbl-bg)" />
          <circle cx="8" cy="17" r="2" fill="var(--mbl-bg)" />
        </template>
      </svg>
      <span class="mobile-tab-bar__label">{{ t(tab.key) }}</span>
    </NuxtLink>
  </nav>
</template>

<script setup lang="ts">
import { MOBILE_TABS } from '~/helpers/mobile-tab-bar';

const { t } = useI18n();
const localePath = useLocalePath();
const { visible, activeTab } = useMobileTabBar();
</script>

<style scoped>
.mobile-tab-bar {
  display: none;
}

@mixin mbl-nav-mobile {
  .mobile-tab-bar {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: var(--z-index-tab-bar);
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    height: var(--mbl-tab-bar-height);
    background: var(--mbl-bg);
    border-top: 1px solid var(--mbl-border);
  }
}

.mobile-tab-bar__tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--mbl-space-3xs);
  min-width: 0;
  padding: 0 var(--mbl-space-3xs);
  color: var(--mbl-text-subtle);
  text-decoration: none;
  -webkit-tap-highlight-color: transparent;
}

.mobile-tab-bar__tab:active {
  background: var(--mbl-bg-hover-light);
}

.mobile-tab-bar__tab:focus {
  outline: none;
}

.mobile-tab-bar__tab:focus-visible {
  outline: 2px solid var(--secondary-color);
  outline-offset: -4px;
  border-radius: var(--mbl-radius-md);
}

.mobile-tab-bar__tab--active {
  color: var(--mbl-link-bright);
}

.mobile-tab-bar__icon {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
}

.mobile-tab-bar__label {
  max-width: 100%;
  overflow: hidden;
  font-size: 0.6875rem;
  font-weight: 500;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

<i18n lang="json">
{
  "en": {
    "sections": "Sections",
    "today": "Today",
    "bible": "Bible",
    "checklist": "Checklist",
    "notes": "Notes",
    "settings": "Settings"
  },
  "de": {
    "sections": "Bereiche",
    "today": "Heute",
    "bible": "Bibel",
    "checklist": "Checkliste",
    "notes": "Notizen",
    "settings": "Einstellungen"
  },
  "es": {
    "sections": "Secciones",
    "today": "Hoy",
    "bible": "Biblia",
    "checklist": "Lista",
    "notes": "Notas",
    "settings": "Ajustes"
  },
  "fr": {
    "sections": "Sections",
    "today": "Aujourd'hui",
    "bible": "Bible",
    "checklist": "Liste",
    "notes": "Notes",
    "settings": "Réglages"
  },
  "ko": {
    "sections": "메뉴",
    "today": "오늘",
    "bible": "성경",
    "checklist": "체크리스트",
    "notes": "노트",
    "settings": "설정"
  },
  "pt": {
    "sections": "Seções",
    "today": "Hoje",
    "bible": "Bíblia",
    "checklist": "Lista",
    "notes": "Notas",
    "settings": "Ajustes"
  },
  "uk": {
    "sections": "Розділи",
    "today": "Сьогодні",
    "bible": "Біблія",
    "checklist": "Список",
    "notes": "Нотатки",
    "settings": "Налаштування"
  }
}
</i18n>
