import type { BibleApps } from '../bible/apps.js';
import { isBibleVersionKey, type BibleVersions } from '../bible/translations.js';
import type { ServerUserSettings } from './api.js';

export type PreferredBibleApp = keyof typeof BibleApps;
export type PreferredBibleVersion = keyof typeof BibleVersions;

export type UserSettings = {
  lookBackDate: string;
  dailyVerseCountGoal: number;
  preferredBibleApp: PreferredBibleApp;
  preferredBibleVersion: PreferredBibleVersion;
  startPage: string;
  passageNoteTagSortOrder: string;
  locale: string;
  includeDeuterocanonical: boolean;
};

export type UserSettingsUpdate = Partial<UserSettings>;

const USER_SETTINGS_KEYS: ReadonlyArray<keyof UserSettings> = [
  'lookBackDate',
  'dailyVerseCountGoal',
  'preferredBibleApp',
  'preferredBibleVersion',
  'startPage',
  'passageNoteTagSortOrder',
  'locale',
  'includeDeuterocanonical',
];

/**
 * Default settings before anything is loaded. The Bible app and version are
 * passed in because the platform picks them (the web default reads
 * `navigator`, which mobile can't call).
 */
export function createDefaultUserSettings(defaults: {
  preferredBibleApp: PreferredBibleApp;
  preferredBibleVersion: PreferredBibleVersion;
}): UserSettings {
  return {
    lookBackDate: '',
    dailyVerseCountGoal: 0,
    preferredBibleApp: defaults.preferredBibleApp,
    preferredBibleVersion: defaults.preferredBibleVersion,
    startPage: 'start',
    passageNoteTagSortOrder: 'label:ascending',
    locale: 'en',
    includeDeuterocanonical: false,
  };
}

/**
 * A copy of `settings` with every known field that `update` sets (anything but
 * `undefined`) applied. Unknown keys are ignored.
 */
export function applySettingsUpdate<S extends UserSettings>(settings: S, update: UserSettingsUpdate): S {
  const next = { ...settings };
  for (const key of USER_SETTINGS_KEYS) {
    const value = update[key];
    if (value !== undefined) {
      (next as Record<string, unknown>)[key] = value;
    }
  }
  return next;
}

/**
 * Server settings as an update that is safe to apply: a Bible version the
 * client doesn't know is dropped (so the current one stays), as are fields the
 * server didn't send.
 */
export function normalizeServerSettings(server: ServerUserSettings): Omit<UserSettingsUpdate, 'preferredBibleApp'> {
  const update: Omit<UserSettingsUpdate, 'preferredBibleApp'> = {
    lookBackDate: server.lookBackDate,
    dailyVerseCountGoal: server.dailyVerseCountGoal,
    preferredBibleVersion: server.preferredBibleVersion && isBibleVersionKey(server.preferredBibleVersion)
      ? server.preferredBibleVersion
      : undefined,
    startPage: server.startPage,
    passageNoteTagSortOrder: server.passageNoteTagSortOrder,
    locale: server.locale,
    includeDeuterocanonical: server.includeDeuterocanonical,
  };
  for (const key of Object.keys(update) as Array<keyof typeof update>) {
    if (update[key] === undefined) { delete update[key]; }
  }
  return update;
}
