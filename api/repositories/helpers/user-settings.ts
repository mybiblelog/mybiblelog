import dayjs from 'dayjs';
import { defaultLocaleBibleVersions, isValidLocaleCode } from '@mybiblelog/shared';
import { UserSettingsDocument } from '../../mongo/documents';
import { UserSettingsRecord } from './types';

/**
 * Builds a user's default settings document. Replaces the per-field `default`
 * functions that lived on the Mongoose `UserSettings` schema; the repository
 * applies these explicitly when creating a user.
 */
export const buildDefaultUserSettings = (locale?: string): UserSettingsDocument => {
  const resolvedLocale = locale || 'en';
  return {
    dailyVerseCountGoal: 86,
    lookBackDate: dayjs().format('YYYY-MM-DD'),
    preferredBibleVersion: isValidLocaleCode(resolvedLocale) ? defaultLocaleBibleVersions[resolvedLocale] : defaultLocaleBibleVersions.en,
    startPage: 'start',
    passageNoteTagSortOrder: 'label:ascending',
    locale: resolvedLocale,
    includeDeuterocanonical: false,
  };
};

export const USER_SETTINGS_KEYS: (keyof UserSettingsRecord)[] = [
  'dailyVerseCountGoal',
  'lookBackDate',
  'preferredBibleVersion',
  'startPage',
  'passageNoteTagSortOrder',
  'locale',
  'includeDeuterocanonical',
];

export const toUserSettingsRecord = (settings: UserSettingsDocument): UserSettingsRecord => {
  return {
    dailyVerseCountGoal: settings.dailyVerseCountGoal,
    lookBackDate: settings.lookBackDate,
    preferredBibleVersion: settings.preferredBibleVersion,
    startPage: settings.startPage,
    passageNoteTagSortOrder: settings.passageNoteTagSortOrder,
    locale: settings.locale,
    // Default legacy documents (created before this field existed) to false.
    includeDeuterocanonical: settings.includeDeuterocanonical ?? false,
  };
};

