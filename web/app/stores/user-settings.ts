import { defineStore } from 'pinia';
import {
  applySettingsUpdate,
  createDefaultUserSettings,
  fetchUserSettings,
  getAppReadingUrl,
  getDefaultBibleApp,
  getDefaultBibleVersion,
  normalizeServerSettings,
  patchUserSettings,
  type PreferredBibleApp,
  type PreferredBibleVersion,
  type UserSettings,
  type UserSettingsUpdate,
} from '@mybiblelog/shared';
import { useDateVerseCountsStore } from '~/stores/date-verse-counts';
import { localStore, sessionStore } from '~/helpers/app-storage';

export type { PreferredBibleApp, PreferredBibleVersion, UserSettings, UserSettingsUpdate };

const DEFAULT_BIBLE_APP = getDefaultBibleApp() as PreferredBibleApp;

const defaultSettings: UserSettings = createDefaultUserSettings({
  preferredBibleApp: DEFAULT_BIBLE_APP,
  preferredBibleVersion: getDefaultBibleVersion(),
});

export const useUserSettingsStore = defineStore('user-settings', {
  state: () => ({
    settings: { ...defaultSettings } as UserSettings,
    readingTrackerResetDelayed: false as boolean,
    isLoaded: false,
  }),
  getters: {
    getReadingUrl: state => (bookIndex: number, chapterIndex: number): string => {
      const app = state.settings.preferredBibleApp;
      const version = state.settings.preferredBibleVersion;
      return getAppReadingUrl(app, version, bookIndex, chapterIndex);
    },
  },
  actions: {
    applySettingsUpdate(update: UserSettingsUpdate): void {
      this.settings = applySettingsUpdate(this.settings, update);
      if (update.lookBackDate !== undefined) {
        useDateVerseCountsStore().cacheDateVerseCounts();
      }
    },

    async updateSettings(update: UserSettingsUpdate): Promise<boolean> {
      const http = useHttp();
      const {
        lookBackDate,
        dailyVerseCountGoal,
        preferredBibleApp,
        preferredBibleVersion,
        startPage,
        passageNoteTagSortOrder,
        locale,
        includeDeuterocanonical,
      } = update;

      try {
        if (preferredBibleApp) {
          localStore.set('preferredBibleApp', preferredBibleApp);
        }

        await patchUserSettings(http, {
          lookBackDate,
          dailyVerseCountGoal,
          preferredBibleVersion,
          startPage,
          passageNoteTagSortOrder,
          locale,
          includeDeuterocanonical,
        });

        this.applySettingsUpdate(update);

        return true;
      }
      catch {
        return false;
      }
    },

    async loadSettings(): Promise<void> {
      this.loadClientSettings();
      if (this.isLoaded) { return; }
      await this.loadServerSettings();
    },

    async loadServerSettings(): Promise<void> {
      const http = useHttp();
      this.applySettingsUpdate(normalizeServerSettings(await fetchUserSettings(http)));

      this.isLoaded = true;
    },

    loadClientSettings(): void {
      const preferredBibleApp = localStore.get('preferredBibleApp') ?? DEFAULT_BIBLE_APP;
      this.readingTrackerResetDelayed = sessionStore.get('readingTrackerResetDelayed') ?? false;
      this.applySettingsUpdate({ preferredBibleApp });
    },

    dismissReadingTrackerReset(): void {
      this.readingTrackerResetDelayed = true;
      sessionStore.set('readingTrackerResetDelayed', true);
    },
  },
});
