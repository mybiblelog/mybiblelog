import { defineStore } from 'pinia';
import type { BibleApps, ReadingLink } from '@mybiblelog/shared';
import {
  BibleVersions,
  fetchUserSettings,
  patchUserSettings,
  getCurrentReadingPlatform,
  getDefaultBibleVersion,
  getReadingLink,
  isBibleAppKey,
} from '@mybiblelog/shared';
import { useDateVerseCountsStore } from '~/stores/date-verse-counts';
import { localStore, sessionStore } from '~/helpers/app-storage';

const DEFAULT_BIBLE_VERSION = getDefaultBibleVersion();

export type PreferredBibleApp = keyof typeof BibleApps;
export type PreferredBibleVersion = keyof typeof BibleVersions;

export type UserSettings = {
  lookBackDate: string;
  dailyVerseCountGoal: number;
  /** `null` until the reader chooses one: links then open in this device's default app. */
  preferredBibleApp: PreferredBibleApp | null;
  preferredBibleVersion: PreferredBibleVersion;
  startPage: string;
  passageNoteTagSortOrder: string;
  locale: string;
  includeDeuterocanonical: boolean;
};

export type UserSettingsUpdate = Partial<Pick<UserSettings,
  | 'lookBackDate'
  | 'dailyVerseCountGoal'
  | 'preferredBibleApp'
  | 'preferredBibleVersion'
  | 'startPage'
  | 'passageNoteTagSortOrder'
  | 'locale'
  | 'includeDeuterocanonical'
>>;

const defaultSettings: UserSettings = {
  lookBackDate: '',
  dailyVerseCountGoal: 0,
  preferredBibleApp: null,
  preferredBibleVersion: DEFAULT_BIBLE_VERSION as PreferredBibleVersion,
  startPage: 'start',
  passageNoteTagSortOrder: 'label:ascending',
  locale: 'en',
  includeDeuterocanonical: false,
};

export const useUserSettingsStore = defineStore('user-settings', {
  state: () => ({
    settings: { ...defaultSettings } as UserSettings,
    readingTrackerResetDelayed: false as boolean,
    isLoaded: false,
  }),
  getters: {
    /**
     * The link for a chapter, with the app and translation it actually opens:
     * `substitution` is set when that differs from the reader's settings.
     */
    getReadingLink: state => (bookIndex: number, chapterIndex: number): ReadingLink => getReadingLink(
      state.settings.preferredBibleApp ?? undefined,
      state.settings.preferredBibleVersion,
      bookIndex,
      chapterIndex,
      getCurrentReadingPlatform(),
    ),
    getReadingUrl(): (bookIndex: number, chapterIndex: number) => string {
      return (bookIndex, chapterIndex) => this.getReadingLink(bookIndex, chapterIndex).url;
    },
  },
  actions: {
    applySettingsUpdate(update: UserSettingsUpdate): void {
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

      if (lookBackDate !== undefined) {
        this.settings.lookBackDate = lookBackDate;
        useDateVerseCountsStore().cacheDateVerseCounts();
      }
      if (dailyVerseCountGoal !== undefined) {
        this.settings.dailyVerseCountGoal = dailyVerseCountGoal;
      }
      if (preferredBibleApp !== undefined) {
        this.settings.preferredBibleApp = preferredBibleApp;
      }
      if (preferredBibleVersion !== undefined) {
        this.settings.preferredBibleVersion = preferredBibleVersion;
      }
      if (startPage !== undefined) {
        this.settings.startPage = startPage;
      }
      if (passageNoteTagSortOrder !== undefined) {
        this.settings.passageNoteTagSortOrder = passageNoteTagSortOrder;
      }
      if (locale !== undefined) {
        this.settings.locale = locale;
      }
      if (includeDeuterocanonical !== undefined) {
        this.settings.includeDeuterocanonical = includeDeuterocanonical;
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
        await patchUserSettings(http, {
          lookBackDate,
          dailyVerseCountGoal,
          preferredBibleVersion,
          preferredBibleApp,
          startPage,
          passageNoteTagSortOrder,
          locale,
          includeDeuterocanonical,
        });

        if (preferredBibleApp !== undefined) {
          this.cacheBibleApp(preferredBibleApp);
        }

        this.applySettingsUpdate({
          lookBackDate,
          dailyVerseCountGoal,
          preferredBibleApp,
          preferredBibleVersion,
          startPage,
          passageNoteTagSortOrder,
          locale,
          includeDeuterocanonical,
        });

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
      const {
        lookBackDate,
        dailyVerseCountGoal,
        preferredBibleVersion,
        preferredBibleApp,
        startPage,
        passageNoteTagSortOrder,
        locale,
        includeDeuterocanonical,
      } = await fetchUserSettings(http);

      const serverBibleApp = preferredBibleApp && isBibleAppKey(preferredBibleApp) ? preferredBibleApp : null;

      this.applySettingsUpdate({
        lookBackDate,
        dailyVerseCountGoal,
        preferredBibleVersion: preferredBibleVersion && (BibleVersions as Record<string, unknown>)[preferredBibleVersion]
          ? preferredBibleVersion as PreferredBibleVersion
          : undefined,
        // Before the app was stored on the server it lived only in this
        // browser; keep that choice (it's uploaded below) rather than dropping it.
        preferredBibleApp: serverBibleApp ?? this.settings.preferredBibleApp,
        startPage,
        passageNoteTagSortOrder,
        locale,
        includeDeuterocanonical,
      });

      this.isLoaded = true;

      if (serverBibleApp) {
        this.cacheBibleApp(serverBibleApp);
      }
      else if (this.settings.preferredBibleApp) {
        await this.uploadDeviceBibleApp(this.settings.preferredBibleApp);
      }
    },

    // TECH-DEBT(legacy-unsupported-reading-pairs): remove once browser-only choices have been uploaded.
    /**
     * Sends a browser-only app choice made before the server stored it. If the
     * server refuses it (its translation isn't offered there), it stays on this
     * device, where reading links say when they open elsewhere.
     */
    async uploadDeviceBibleApp(app: PreferredBibleApp): Promise<void> {
      try {
        await patchUserSettings(useHttp(), { preferredBibleApp: app });
      }
      catch {
        // Retried on the next load.
      }
    },

    /** Remembers the app on this device too, so links work before settings load. */
    cacheBibleApp(app: PreferredBibleApp | null): void {
      if (app) {
        localStore.set('preferredBibleApp', app);
      }
      else {
        localStore.remove('preferredBibleApp');
      }
    },

    loadClientSettings(): void {
      const preferredBibleApp = localStore.get('preferredBibleApp');
      this.readingTrackerResetDelayed = sessionStore.get('readingTrackerResetDelayed') ?? false;
      this.applySettingsUpdate({ preferredBibleApp });
    },

    dismissReadingTrackerReset(): void {
      this.readingTrackerResetDelayed = true;
      sessionStore.set('readingTrackerResetDelayed', true);
    },
  },
});
