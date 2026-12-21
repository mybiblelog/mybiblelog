<template>
  <div>
    <site-nav />
    <div class="site-container">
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
    <app-achievements v-if="popups.achievements" />
    <log-entry-editor-modal v-if="popups.logEntryEditor" />
    <passage-note-editor-modal v-if="popups.passageNoteEditor" />
    <passage-note-tag-editor-modal v-if="popups.passageNoteTagEditor" />
    <just-opened-modal v-if="popups.justOpened" />
    <action-sheet-modal v-if="popups.actionSheet" />
    <auth-code-modal v-if="popups.authCode" />
  </div>
</template>

<script setup lang="ts">
import SiteNav from '~/components/layout/SiteNav.vue';
import MobileTabBar from '~/components/layout/MobileTabBar.vue';
import AppToaster from '~/components/ui/AppToaster.vue';
import PwaPrompt from '~/components/ui/PwaPrompt.vue';
import AppDialog from '~/components/popups/AppDialog.vue';
import { useAchievementsStore } from '~/stores/achievements';
import { useActionSheetStore } from '~/stores/action-sheet';
import { useAuthStore } from '~/stores/auth';
import { useAuthCodeStore } from '~/stores/auth-code';
import { useJustOpenedStore } from '~/stores/just-opened';
import { useLogEntryEditorStore } from '~/stores/log-entry-editor';
import { usePassageNoteEditorStore } from '~/stores/passage-note-editor';
import { usePassageNoteTagEditorStore } from '~/stores/passage-note-tag-editor';
import { useThemeStore } from '~/stores/theme';

// The popups below render nothing until their store opens them, yet with their
// forms and seven languages of messages they were most of this layout's chunk,
// which every page loads. Each is fetched and mounted the first time its store
// opens it, then stays mounted so later opens and closes behave as before.
// Signed-in users prefetch them all once the app is idle, so a first open
// doesn't wait on the network. (A component mounted already open needs
// `appear` on its Transition to animate in.)
const popupLoaders = {
  achievements: () => import('~/components/popups/AppAchievements.vue'),
  logEntryEditor: () => import('~/components/popups/LogEntryEditorModal.vue'),
  passageNoteEditor: () => import('~/components/popups/PassageNoteEditorModal.vue'),
  passageNoteTagEditor: () => import('~/components/popups/PassageNoteTagEditorModal.vue'),
  justOpened: () => import('~/components/popups/JustOpenedModal.vue'),
  actionSheet: () => import('~/components/popups/ActionSheetModal.vue'),
  authCode: () => import('~/components/popups/AuthCodeModal.vue'),
};
const AppAchievements = defineAsyncComponent(popupLoaders.achievements);
const LogEntryEditorModal = defineAsyncComponent(popupLoaders.logEntryEditor);
const PassageNoteEditorModal = defineAsyncComponent(popupLoaders.passageNoteEditor);
const PassageNoteTagEditorModal = defineAsyncComponent(popupLoaders.passageNoteTagEditor);
const JustOpenedModal = defineAsyncComponent(popupLoaders.justOpened);
const ActionSheetModal = defineAsyncComponent(popupLoaders.actionSheet);
const AuthCodeModal = defineAsyncComponent(popupLoaders.authCode);

const achievementsStore = useAchievementsStore();
const actionSheetStore = useActionSheetStore();
const authCodeStore = useAuthCodeStore();
const justOpenedStore = useJustOpenedStore();
const logEntryEditorStore = useLogEntryEditorStore();
const passageNoteEditorStore = usePassageNoteEditorStore();
const passageNoteTagEditorStore = usePassageNoteTagEditorStore();

type PopupName = keyof typeof popupLoaders;

const isOpen: Record<PopupName, () => boolean> = {
  achievements: () => achievementsStore.open,
  logEntryEditor: () => logEntryEditorStore.open,
  passageNoteEditor: () => passageNoteEditorStore.open,
  passageNoteTagEditor: () => passageNoteTagEditorStore.open,
  justOpened: () => justOpenedStore.open,
  actionSheet: () => actionSheetStore.open,
  authCode: () => authCodeStore.isOpen,
};

const popups = reactive({} as Record<PopupName, boolean>);
for (const [name, open] of Object.entries(isOpen) as [PopupName, () => boolean][]) {
  popups[name] = open();
  if (!popups[name]) {
    // A closed popup's first change is always to open.
    watch(open, () => { popups[name] = true; }, { once: true });
  }
}

const authStore = useAuthStore();
onNuxtReady(() => {
  if (authStore.loggedIn) {
    for (const load of Object.values(popupLoaders)) {
      load().catch(() => {});
    }
  }
});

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
