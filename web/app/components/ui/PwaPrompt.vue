<template>
  <client-only>
    <div class="pwa-prompt no-print">
      <!-- Update available: a new service worker is waiting -->
      <div
        v-if="promptKind === 'refresh'"
        class="mbl-notification mbl-notification--info pwa-prompt__card"
        role="alert"
        data-testid="pwa-refresh-prompt"
      >
        <span class="pwa-prompt__text">{{ t('new_version') }}</span>
        <div class="pwa-prompt__actions">
          <button
            class="mbl-button mbl-button--primary mbl-button--sm"
            type="button"
            data-testid="pwa-reload"
            @click="pwa?.updateServiceWorker()"
          >
            {{ t('reload') }}
          </button>
          <button
            class="mbl-button mbl-button--sm"
            type="button"
            data-testid="pwa-refresh-dismiss"
            @click="pwa?.cancelPrompt()"
          >
            {{ t('dismiss') }}
          </button>
        </div>
      </div>

      <!-- Ready to work offline -->
      <div
        v-else-if="promptKind === 'offline-ready'"
        class="mbl-notification mbl-notification--success pwa-prompt__card"
        role="status"
        data-testid="pwa-offline-ready"
      >
        <span class="pwa-prompt__text">{{ t('offline_ready') }}</span>
        <button
          class="mbl-delete"
          type="button"
          :aria-label="t('dismiss')"
          data-testid="pwa-offline-dismiss"
          @click="pwa?.cancelPrompt()"
        />
      </div>

      <!-- Install prompt available (not yet installed) -->
      <div
        v-else-if="promptKind === 'install'"
        class="mbl-notification pwa-prompt__card"
        role="status"
        data-testid="pwa-install-prompt"
      >
        <span class="pwa-prompt__text">{{ t('install_prompt') }}</span>
        <div class="pwa-prompt__actions">
          <button
            class="mbl-button mbl-button--primary mbl-button--sm"
            type="button"
            data-testid="pwa-install"
            @click="pwa?.install()"
          >
            {{ t('install') }}
          </button>
          <button
            class="mbl-button mbl-button--sm"
            type="button"
            data-testid="pwa-install-dismiss"
            @click="pwa?.cancelInstall()"
          >
            {{ t('dismiss') }}
          </button>
        </div>
      </div>
    </div>
  </client-only>
</template>

<script setup lang="ts">
import { useAuthStore } from '~/stores/auth';

const { t } = useI18n();
const route = useRoute();
const authStore = useAuthStore();

// $pwa is injected by @vite-pwa/nuxt on the client only; it's undefined during
// SSR and until the plugin runs, so every access is optional-chained.
const { $pwa } = useNuxtApp();
const pwa = $pwa;

type PwaPromptKind = 'refresh' | 'offline-ready' | 'install' | null;

// Single source of truth for which card is shown; precedence is refresh > offline-ready > install.
const promptKind = computed<PwaPromptKind>(() => {
  // needRefresh fires spuriously in dev: the dev worker is /dev-sw.js?dev-sw while a
  // build serves /sw.js, and `npm run -w web dev` and `preview` share port 3000, so a
  // leftover registration reports `isExternal`/`waiting` and trips the prompt. There is
  // no such thing as a new release in dev, so never offer the reload there.
  if (pwa?.needRefresh && !import.meta.dev) { return 'refresh'; }
  // Offline readiness is meaningless without an account (nothing's been logged
  // yet) and out of place on content pages (marketing/legal pages, not the app).
  if (pwa?.offlineReady && authStore.loggedIn && !route.meta?.contentPage) { return 'offline-ready'; }
  if (pwa?.showInstallPrompt) { return 'install'; }
  return null;
});

// The offline-ready notice is informational, so it clears itself rather than
// sitting over the page until its small close button is found. The refresh and
// install prompts ask for a decision and stay until answered.
const OFFLINE_READY_DISMISS_MS = 5000;
let offlineReadyTimer: ReturnType<typeof setTimeout> | null = null;

const clearOfflineReadyTimer = () => {
  if (offlineReadyTimer) {
    clearTimeout(offlineReadyTimer);
    offlineReadyTimer = null;
  }
};

watch(promptKind, (kind) => {
  clearOfflineReadyTimer();
  if (kind === 'offline-ready') {
    offlineReadyTimer = setTimeout(() => {
      offlineReadyTimer = null;
      pwa?.cancelPrompt();
    }, OFFLINE_READY_DISMISS_MS);
  }
}, { immediate: true });

onBeforeUnmount(clearOfflineReadyTimer);
</script>

<style scoped>
.pwa-prompt {
  position: fixed;
  bottom: calc(1rem + var(--mbl-bottom-chrome));
  left: 1rem;
  right: 1rem;

  /* Under modals: these notices can wait, and above the tab bar they'd
     otherwise cover a tall modal's footer buttons. */
  z-index: var(--z-index-floating-notice);
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-xs);
  pointer-events: none;
}

.pwa-prompt__card {
  max-width: 420px;
  margin: 0 auto;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mbl-space-md);
  box-shadow: var(--mbl-ring-knockout), var(--mbl-shadow-floating);
  pointer-events: auto;
}

.pwa-prompt__text {
  flex: 1;
}

.pwa-prompt__actions {
  display: flex;
  gap: var(--mbl-space-xs);
  flex-shrink: 0;
}
</style>

<i18n lang="json">
{
  "en": {
    "new_version": "A new version is available.",
    "reload": "Reload",
    "dismiss": "Dismiss",
    "offline_ready": "App ready to work offline.",
    "install_prompt": "Install My Bible Log on your device.",
    "install": "Install"
  },
  "de": {
    "new_version": "Eine neue Version ist verfügbar.",
    "reload": "Neu laden",
    "dismiss": "Schließen",
    "offline_ready": "App ist offline einsatzbereit.",
    "install_prompt": "Installieren Sie My Bible Log auf Ihrem Gerät.",
    "install": "Installieren"
  },
  "es": {
    "new_version": "Hay una nueva versión disponible.",
    "reload": "Recargar",
    "dismiss": "Descartar",
    "offline_ready": "La aplicación está lista para funcionar sin conexión.",
    "install_prompt": "Instala My Bible Log en tu dispositivo.",
    "install": "Instalar"
  },
  "fr": {
    "new_version": "Une nouvelle version est disponible.",
    "reload": "Recharger",
    "dismiss": "Ignorer",
    "offline_ready": "L'application est prête à fonctionner hors ligne.",
    "install_prompt": "Installez My Bible Log sur votre appareil.",
    "install": "Installer"
  },
  "ko": {
    "new_version": "새 버전이 있습니다.",
    "reload": "새로고침",
    "dismiss": "닫기",
    "offline_ready": "앱이 오프라인에서 사용할 준비가 되었습니다.",
    "install_prompt": "기기에 My Bible Log를 설치하세요.",
    "install": "설치"
  },
  "pt": {
    "new_version": "Uma nova versão está disponível.",
    "reload": "Recarregar",
    "dismiss": "Dispensar",
    "offline_ready": "O aplicativo está pronto para funcionar offline.",
    "install_prompt": "Instale o My Bible Log no seu dispositivo.",
    "install": "Instalar"
  },
  "uk": {
    "new_version": "Доступна нова версія.",
    "reload": "Перезавантажити",
    "dismiss": "Закрити",
    "offline_ready": "Застосунок готовий до роботи офлайн.",
    "install_prompt": "Встановіть My Bible Log на свій пристрій.",
    "install": "Встановити"
  }
}
</i18n>
