<template>
  <div>
    <site-nav />
    <div class="site-container">
      <email-verification-prompt />
      <slot />
    </div>
    <!-- Expose runtime config for e2e tests. v-if="hydrated" ensures this only
         appears after Vue mounts, so tests that waitForFunction on this element
         are guaranteed to wait for full hydration. -->
    <div
      v-if="hydrated"
      data-testid="app-config"
      :data-require-email-verification="String(config.public.requireEmailVerification)"
      style="display:none"
    />
    <mobile-tab-bar />
    <app-toaster />
    <pwa-prompt />
    <app-dialog />
    <app-achievements />
    <log-entry-editor-modal />
    <passage-note-editor-modal />
    <passage-note-tag-editor-modal />
    <just-opened-modal />
    <action-sheet-modal />
    <auth-code-modal />
  </div>
</template>

<script setup lang="ts">
import SiteNav from '~/components/layout/SiteNav.vue';
import MobileTabBar from '~/components/layout/MobileTabBar.vue';
import AppToaster from '~/components/ui/AppToaster.vue';
import PwaPrompt from '~/components/ui/PwaPrompt.vue';
import AppDialog from '~/components/popups/AppDialog.vue';
import AppAchievements from '~/components/popups/AppAchievements.vue';
import LogEntryEditorModal from '~/components/popups/LogEntryEditorModal.vue';
import PassageNoteEditorModal from '~/components/popups/PassageNoteEditorModal.vue';
import PassageNoteTagEditorModal from '~/components/popups/PassageNoteTagEditorModal.vue';
import JustOpenedModal from '~/components/popups/JustOpenedModal.vue';
import ActionSheetModal from '~/components/popups/ActionSheetModal.vue';
import AuthCodeModal from '~/components/popups/AuthCodeModal.vue';
import EmailVerificationPrompt from '~/components/ui/EmailVerificationPrompt.vue';
import { useThemeStore } from '~/stores/theme';

const config = useRuntimeConfig();
const themeStore = useThemeStore();
const { locale } = useI18n();
const { visible: tabBarVisible } = useMobileTabBar();

const hydrated = ref(false);
onMounted(() => { hydrated.value = true; });

useHead({
  htmlAttrs: {
    lang: () => locale.value,
    'data-theme': () => themeStore.mode === 'system' ? undefined : themeStore.mode,
    style: () => `color-scheme: ${themeStore.resolvedTheme};`,
  },
  bodyAttrs: {
    class: () => ['has-site-nav-fixed', tabBarVisible.value ? 'has-mobile-tab-bar' : ''].filter(Boolean).join(' '),
  },
});
</script>
