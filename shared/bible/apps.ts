import Bible from './index.ts';
import {
  bibleVersions,
  BibleVersions,
  defaultLocaleBibleVersions,
  getDefaultBibleVersion,
  isBibleVersionKey,
} from './translations.ts';
import { getMobileOperatingSystem, isMobileOperatingSystem } from '../platform/device.ts';
import type { LocaleCode } from '../platform/i18n.ts';

export {
  BibleVersions,
  isBibleVersionKey,
  defaultLocaleBibleVersions,
  bibleVersionNames,
  bibleVersionOptions,
  localeVersionGroups,
  getDefaultBibleVersion,
} from './translations.ts';

const getYouVersionReadingURL = (version: keyof typeof BibleVersions, bookIndex: number, chapterIndex: number) => {
  const bookUsfmCode = Bible.getBookUsfmCode(bookIndex);
  const url = `youversion://bible?reference=${bookUsfmCode}.${chapterIndex}.${version}`;
  return url;
};

const getBibleComReadingURL = (version: keyof typeof BibleVersions, bookIndex: number, chapterIndex: number) => {
  // Example: https://www.bible.com/bible/1/GEN.1.KJV
  const versionId = bibleVersions[version].apps.bibleComVersionId!;
  const bookUsfmCode = Bible.getBookUsfmCode(bookIndex);
  const url = `https://www.bible.com/bible/${versionId}/${bookUsfmCode}.${chapterIndex}.${version}`;
  return url;
};

const getBlueLetterBibleReadingURL = (version: keyof typeof BibleVersions, bookIndex: number, chapterIndex: number) => {
  // Example: https://www.blueletterbible.org/nasb20/1jo/3/1/s_1162001
  const versionCode = bibleVersions[version].apps.blueLetterBible!;
  // Get app-specific book code
  const bookCode = Bible.getBookBlbCode(bookIndex);
  const url = `https://www.blueletterbible.org/${versionCode}/${bookCode}/${chapterIndex}/1`;
  return url;
};

const getBibleGatewayReadingURL = (version: keyof typeof BibleVersions, bookIndex: number, chapterIndex: number) => {
  // Example: https://www.biblegateway.com/passage/?search=John+3&version=NIV
  const versionCode = bibleVersions[version].apps.bibleGateway!;
  const bookName = Bible.getBookName(bookIndex, 'en');
  const chapterReference = `${bookName} ${chapterIndex}`;
  const url = encodeURI(`https://www.biblegateway.com/passage/?version=${versionCode}&search=${chapterReference}`);
  return url;
};

const getOliveTreeReadingUrl = (version: keyof typeof BibleVersions, bookIndex: number, chapterIndex: number) => {
  return `olivetree://bible/${bookIndex}.${chapterIndex}.1`;
};

const getLogosReadingURL = (version: keyof typeof BibleVersions, bookIndex: number, chapterIndex: number) => {
  // Example: https://ref.ly/Romans%208;NIV
  // ref.ly is Logos's reference-link service; it redirects into the Logos web
  // app (app.logos.com), resolving the resource edition + Logos book number.
  const versionCode = bibleVersions[version].apps.logos!;
  const bookName = Bible.getBookName(bookIndex, 'en');
  // Full book name, space-separated from the chapter, URL-encoded.
  // e.g. "Song of Songs 2" -> "Song%20of%20Songs%202" (do NOT glue -- glued
  // multi-word names like "SongofSongs2" don't reliably resolve on ref.ly).
  const reference = encodeURIComponent(`${bookName} ${chapterIndex}`);
  return `https://ref.ly/${reference};${versionCode}`;
};

const JW_ORG_WTLOCALE_BY_LOCALE: Record<LocaleCode, string> = {
  en: 'E',
  es: 'S',
  fr: 'F',
  de: 'X',
  pt: 'T',
  ko: 'KO',
  uk: 'K',
};

const getJwOrgReadingURL = (version: keyof typeof BibleVersions, bookIndex: number, chapterIndex: number) => {
  // Example: https://www.jw.org/finder?wtlocale=E&pub=nwtsty&bible=43003000
  const locale = bibleVersions[version]?.locale ?? 'en';
  const wtlocale = JW_ORG_WTLOCALE_BY_LOCALE[locale];
  const book = String(bookIndex).padStart(2, '0');
  const chapter = String(chapterIndex).padStart(3, '0');
  return `https://www.jw.org/finder?wtlocale=${wtlocale}&pub=nwtsty&bible=${book}${chapter}000`;
};

// USCCB book slugs are the English book name, lowercased, with spaces and
// punctuation removed: "Song of Songs" -> "songofsongs", "1 Samuel" -> "1samuel".
const getUsccbBookSlug = (bookIndex: number) => Bible.getBookName(bookIndex, 'en').toLowerCase().replace(/[^a-z0-9]/g, '');

const getUsccbReadingURL = (version: keyof typeof BibleVersions, bookIndex: number, chapterIndex: number) => {
  // Example: https://bible.usccb.org/bible/songofsongs/2
  // The USCCB site offers only the New American Bible Revised Edition, so the version is ignored.
  return `https://bible.usccb.org/bible/${getUsccbBookSlug(bookIndex)}/${chapterIndex}`;
};

export const BibleApps = {
  YOUVERSIONAPP: 'YOUVERSIONAPP',
  BIBLECOM: 'BIBLECOM',
  BLUELETTERBIBLE: 'BLUELETTERBIBLE',
  BIBLEGATEWAY: 'BIBLEGATEWAY',
  OLIVETREE: 'OLIVETREE',
  LOGOS: 'LOGOS',
  JWORG: 'JWORG',
  USCCB: 'USCCB',
} as const;

/*
 * The reader's version usually has no deuterocanonical books (NASB, NIV, ESV...),
 * so deuterocanonical passages open in a fixed edition that has all of them.
 * Blue Letter Bible has no deuterocanonical pages, Olive Tree's book numbers
 * for them aren't known, and jw.org's New World Translation has none, so those
 * apps fall back to Bible Gateway.
 *
 * Additions to Esther is modelled as additions A-F (chapters 1-6); the other
 * editions number it differently, hence the per-addition chapter maps.
 */
const DC_BIBLE_COM_VERSION = { id: 546, code: 'KJVAAE' };
const DC_BIBLE_GATEWAY_VERSION = 'NRSVA';
const DC_LOGOS_VERSION = 'NRSV';

// KJVAAE chapter codes: Esther additions sit in KJV chapters 10-16 (codes 1_1-7_1),
// and Sirach 1 / Susanna use a "_n" code because of a prologue/intro chapter.
const KJVAAE_ESTHER_ADDITION_CHAPTERS = ['2_1', '4_1', '4_1', '6_1', '7_1', '1_1'];
const KJVAAE_CHAPTER_CODES: Record<string, Record<number, string>> = {
  SIR: { 1: '1_2' },
  SUS: { 1: '1_1' },
};
// The Greek Esther chapter each addition A-F is printed in. The NRSV editions
// disagree on C and D: NRSVA prints them in chapter 4, NRSVue (what ref.ly
// resolves NRSV to) in chapter 5.
const NRSVA_GREEK_ESTHER_ADDITION_CHAPTERS = [1, 3, 4, 4, 8, 10];
const NRSVUE_GREEK_ESTHER_ADDITION_CHAPTERS = [1, 3, 5, 5, 8, 10];

// The NABRE on the USCCB site is a Catholic edition: the Esther additions
// A-F are printed inside the Hebrew chapters (A before 1:1, B after 3:13,
// C after 4:17, D in place of 5:1-2, E after 8:12, F after 10:3), and the
// Prayer of Azariah, Susanna and Bel and the Dragon are Daniel 3, 13 and 14.
const NABRE_ESTHER_ADDITION_CHAPTERS = [1, 3, 4, 5, 8, 10];
const NABRE_DANIEL_ADDITION_CHAPTERS: Record<string, number> = { S3Y: 3, SUS: 13, BEL: 14 };

const getDeuterocanonicalUsccbReadingUrl = (bookIndex: number, chapterIndex: number) => {
  const usfm = Bible.getBookUsfmCode(bookIndex);
  if (usfm === 'ESG') {
    return `https://bible.usccb.org/bible/esther/${NABRE_ESTHER_ADDITION_CHAPTERS[chapterIndex - 1] ?? 1}`;
  }
  const danielChapter = NABRE_DANIEL_ADDITION_CHAPTERS[usfm];
  if (danielChapter) {
    return `https://bible.usccb.org/bible/daniel/${danielChapter}`;
  }
  // Baruch 6 is the Letter of Jeremiah in the NABRE too, so the other books map directly.
  return `https://bible.usccb.org/bible/${getUsccbBookSlug(bookIndex)}/${chapterIndex}`;
};

const getDeuterocanonicalYouVersionChapter = (bookIndex: number, chapterIndex: number): string => {
  const usfm = Bible.getBookUsfmCode(bookIndex);
  if (usfm === 'ESG') {
    return KJVAAE_ESTHER_ADDITION_CHAPTERS[chapterIndex - 1] ?? '1_1';
  }
  return KJVAAE_CHAPTER_CODES[usfm]?.[chapterIndex] ?? String(chapterIndex);
};

const getDeuterocanonicalReference = (
  bookIndex: number,
  chapterIndex: number,
  greekEstherChapters: number[],
): { book: string; chapter: number } => {
  const usfm = Bible.getBookUsfmCode(bookIndex);
  if (usfm === 'ESG') {
    return { book: 'Greek Esther', chapter: greekEstherChapters[chapterIndex - 1] ?? 1 };
  }
  if (usfm === 'BAR' && chapterIndex === 6) {
    return { book: 'Letter of Jeremiah', chapter: 1 };
  }
  return { book: Bible.getBookName(bookIndex, 'en'), chapter: chapterIndex };
};

const getDeuterocanonicalReadingUrl = (app: keyof typeof BibleApps, bookIndex: number, chapterIndex: number) => {
  const usfm = Bible.getBookUsfmCode(bookIndex);
  const { id, code } = DC_BIBLE_COM_VERSION;
  switch (app) {
  case BibleApps.YOUVERSIONAPP:
    return `youversion://bible?reference=${usfm}.${getDeuterocanonicalYouVersionChapter(bookIndex, chapterIndex)}.${code}`;
  case BibleApps.BIBLECOM:
    return `https://www.bible.com/bible/${id}/${usfm}.${getDeuterocanonicalYouVersionChapter(bookIndex, chapterIndex)}.${code}`;
  case BibleApps.USCCB:
    return getDeuterocanonicalUsccbReadingUrl(bookIndex, chapterIndex);
  case BibleApps.LOGOS: {
    const { book, chapter } = getDeuterocanonicalReference(bookIndex, chapterIndex, NRSVUE_GREEK_ESTHER_ADDITION_CHAPTERS);
    // ref.ly resolves the single-chapter Letter of Jeremiah only without a chapter number.
    const reference = book === 'Letter of Jeremiah' ? book : `${book} ${chapter}`;
    return `https://ref.ly/${encodeURIComponent(reference)};${DC_LOGOS_VERSION}`;
  }
  default: {
    const { book, chapter } = getDeuterocanonicalReference(bookIndex, chapterIndex, NRSVA_GREEK_ESTHER_ADDITION_CHAPTERS);
    return encodeURI(`https://www.biblegateway.com/passage/?version=${DC_BIBLE_GATEWAY_VERSION}&search=${book} ${chapter}`);
  }
  }
};

export type BibleApp = keyof typeof BibleApps;
export type BibleVersion = keyof typeof BibleVersions;

export const isBibleAppKey = (s: string): s is BibleApp =>
  Object.prototype.hasOwnProperty.call(BibleApps, s);

/** Where a reading link is opened from, which decides which apps can open it. */
export type ReadingPlatform = 'web-desktop' | 'web-mobile' | 'android' | 'ios';

const ALL_PLATFORMS: readonly ReadingPlatform[] = ['web-desktop', 'web-mobile', 'android', 'ios'];
const MOBILE_PLATFORMS: readonly ReadingPlatform[] = ['web-mobile', 'android', 'ios'];

/**
 * How an app treats the reader's translation:
 * - `selectable`: the link names the translation, so only translations the app offers can be paired with it.
 * - `fixed`: the site offers a single edition (`fixedEditionName`) and ignores the translation.
 * - `in-app`: the link can't name a translation; the app opens the one chosen inside it.
 */
export type BibleAppVersionMode = 'selectable' | 'fixed' | 'in-app';

export interface BibleAppDefinition {
  name: string;
  versionMode: BibleAppVersionMode;
  /** The only edition a `fixed` app opens. */
  fixedEditionName?: string;
  /** Where the app's links work. A deep link to a native app does nothing in a desktop browser. */
  platforms: readonly ReadingPlatform[];
  /** A website with the same translations, used where the app can't open. */
  webEquivalent?: BibleApp;
}

export const bibleApps: Record<BibleApp, BibleAppDefinition> = {
  [BibleApps.BIBLEGATEWAY]: { name: 'Bible Gateway', versionMode: 'selectable', platforms: ALL_PLATFORMS },
  [BibleApps.YOUVERSIONAPP]: {
    name: 'YouVersion App',
    versionMode: 'selectable',
    platforms: MOBILE_PLATFORMS,
    webEquivalent: BibleApps.BIBLECOM,
  },
  [BibleApps.BIBLECOM]: { name: 'Bible.com (YouVersion)', versionMode: 'selectable', platforms: ALL_PLATFORMS },
  [BibleApps.BLUELETTERBIBLE]: { name: 'Blue Letter Bible', versionMode: 'selectable', platforms: ALL_PLATFORMS },
  [BibleApps.OLIVETREE]: { name: 'Olive Tree App', versionMode: 'in-app', platforms: MOBILE_PLATFORMS },
  [BibleApps.LOGOS]: { name: 'Logos', versionMode: 'selectable', platforms: ALL_PLATFORMS },
  [BibleApps.JWORG]: {
    name: 'JW.org',
    versionMode: 'fixed',
    fixedEditionName: 'New World Translation',
    platforms: ALL_PLATFORMS,
  },
  [BibleApps.USCCB]: {
    name: 'USCCB',
    versionMode: 'fixed',
    fixedEditionName: 'New American Bible Revised Edition',
    platforms: ALL_PLATFORMS,
  },
};

/**
 * Whether a link to `app` opens `version` itself. `fixed` and `in-app` apps
 * accept any translation, because their links don't carry one: the settings
 * screens say which edition they open instead.
 */
export const isVersionSupportedByApp = (app: string, version: string): boolean => {
  if (!isBibleAppKey(app) || !isBibleVersionKey(version)) { return false; }
  if (bibleApps[app].versionMode !== 'selectable') { return true; }
  const codes = bibleVersions[version].apps;
  switch (app) {
  case BibleApps.YOUVERSIONAPP:
  case BibleApps.BIBLECOM:
    return codes.bibleComVersionId !== undefined;
  case BibleApps.BLUELETTERBIBLE:
    return codes.blueLetterBible !== undefined;
  case BibleApps.BIBLEGATEWAY:
    return codes.bibleGateway !== undefined;
  case BibleApps.LOGOS:
    return codes.logos !== undefined;
  default:
    return false;
  }
};

/** The translations a link to `app` can open, in `BibleVersions` order. */
export const getSupportedVersions = (app: BibleApp): BibleVersion[] =>
  (Object.keys(BibleVersions) as BibleVersion[]).filter(version => isVersionSupportedByApp(app, version));

export const isAppAvailableOnPlatform = (app: BibleApp, platform: ReadingPlatform): boolean =>
  bibleApps[app].platforms.includes(platform);

/** The apps that work on `platform`, in display order. */
export const getAvailableApps = (platform: ReadingPlatform): BibleApp[] =>
  (Object.keys(bibleApps) as BibleApp[]).filter(app => isAppAvailableOnPlatform(app, platform));

/** Sites tried, in order, when the reader's app can't open their translation here. */
const SUBSTITUTE_APP_ORDER: readonly BibleApp[] = [
  BibleApps.BIBLEGATEWAY,
  BibleApps.BIBLECOM,
  BibleApps.LOGOS,
  BibleApps.BLUELETTERBIBLE,
];

const findSubstituteApp = (version: BibleVersion, platform: ReadingPlatform, preferred?: BibleApp): BibleApp | undefined =>
  [...(preferred ? [preferred] : []), ...SUBSTITUTE_APP_ORDER].find(app =>
    isAppAvailableOnPlatform(app, platform) && isVersionSupportedByApp(app, version));

/** The platform the current JavaScript runtime is, for web callers. Native callers pass their own. */
export const getCurrentReadingPlatform = (): ReadingPlatform =>
  (isMobileOperatingSystem() ? 'web-mobile' : 'web-desktop');

/**
 * Gets the Bible app to use when the reader hasn't chosen one: the YouVersion
 * app on Android, where its deep link opens reliably, Bible Gateway elsewhere.
 * With a `version`, an app that offers it is chosen instead of one that doesn't.
 */
export const getDefaultBibleApp = (platform: ReadingPlatform = getCurrentReadingPlatform(), version?: string): BibleApp => {
  const onAndroid = platform === 'android' || (platform === 'web-mobile' && getMobileOperatingSystem() === 'Android');
  const preferred: BibleApp = onAndroid ? BibleApps.YOUVERSIONAPP : BibleApps.BIBLEGATEWAY;
  if (!version || !isBibleVersionKey(version)) { return preferred; }
  return findSubstituteApp(version, platform, preferred) ?? preferred;
};

export type ReadingSubstitution = {
  /**
   * - `app-unavailable-on-platform`: the app can't open here (e.g. a native app in a desktop browser).
   * - `version-unsupported`: the app doesn't offer the translation, so another site opens it.
   * - `version-unavailable`: no reading app offers the translation, so another translation opens.
   */
  reason: 'app-unavailable-on-platform' | 'version-unsupported' | 'version-unavailable';
  requestedApp: BibleApp;
  requestedVersion: BibleVersion;
};

export type ReadingTarget = {
  app: BibleApp;
  version: BibleVersion;
  /** Set whenever the link doesn't open exactly the reader's app and translation, so the UI can say so. */
  substitution?: ReadingSubstitution;
};

/**
 * Decides which app and translation a reading link opens, given the reader's
 * settings. The translation is kept wherever any site offers it: when the
 * reader's app can't open it here, another site that has it is used, and
 * `substitution` says why. Values that aren't app or translation keys (unset
 * or stale settings) are replaced by the defaults without a substitution.
 */
export const resolveReadingTarget = (app: string | undefined, version: string | undefined, platform: ReadingPlatform): ReadingTarget => {
  const requestedVersion: BibleVersion = version && isBibleVersionKey(version) ? version : getDefaultBibleVersion();
  const requestedApp: BibleApp = app && isBibleAppKey(app) ? app : getDefaultBibleApp(platform, requestedVersion);

  const availableHere = isAppAvailableOnPlatform(requestedApp, platform);
  if (availableHere && isVersionSupportedByApp(requestedApp, requestedVersion)) {
    return { app: requestedApp, version: requestedVersion };
  }

  const reason: ReadingSubstitution['reason'] = availableHere ? 'version-unsupported' : 'app-unavailable-on-platform';
  const substituteApp = findSubstituteApp(requestedVersion, platform, bibleApps[requestedApp].webEquivalent);
  if (substituteApp) {
    return { app: substituteApp, version: requestedVersion, substitution: { reason, requestedApp, requestedVersion } };
  }

  // No site offers this translation: open the same language's default translation, and say so.
  const fallbackApp = availableHere ? requestedApp : BibleApps.BIBLEGATEWAY;
  const localeDefault = defaultLocaleBibleVersions[bibleVersions[requestedVersion].locale];
  const fallbackVersion = isVersionSupportedByApp(fallbackApp, localeDefault) ? localeDefault : getDefaultBibleVersion();
  return {
    app: fallbackApp,
    version: fallbackVersion,
    substitution: { reason: 'version-unavailable', requestedApp, requestedVersion },
  };
};

/**
 * Builds the URL that opens a chapter in `app`, in `version`. The pair must be
 * supported (see {@link isVersionSupportedByApp}); go through
 * {@link getReadingLink} to resolve the reader's settings first.
 * Deuterocanonical chapters open in a fixed edition whatever the version.
 */
export const getAppReadingUrl = (app: BibleApp, version: BibleVersion, bookIndex: number, chapterIndex: number) => {
  if (Bible.isDeuterocanonical(bookIndex)) {
    return getDeuterocanonicalReadingUrl(app, bookIndex, chapterIndex);
  }
  if (!isVersionSupportedByApp(app, version)) {
    throw new Error(`${app} does not offer ${version}`);
  }
  switch (app) {
  case BibleApps.YOUVERSIONAPP:
    return getYouVersionReadingURL(version, bookIndex, chapterIndex);
  case BibleApps.BIBLECOM:
    return getBibleComReadingURL(version, bookIndex, chapterIndex);
  case BibleApps.BLUELETTERBIBLE:
    return getBlueLetterBibleReadingURL(version, bookIndex, chapterIndex);
  case BibleApps.OLIVETREE:
    return getOliveTreeReadingUrl(version, bookIndex, chapterIndex);
  case BibleApps.LOGOS:
    return getLogosReadingURL(version, bookIndex, chapterIndex);
  case BibleApps.JWORG:
    return getJwOrgReadingURL(version, bookIndex, chapterIndex);
  case BibleApps.USCCB:
    return getUsccbReadingURL(version, bookIndex, chapterIndex);
  case BibleApps.BIBLEGATEWAY:
  default:
    return getBibleGatewayReadingURL(version, bookIndex, chapterIndex);
  }
};

export type ReadingLink = ReadingTarget & { url: string };

/**
 * Resolves the reader's settings (see {@link resolveReadingTarget}) and builds
 * the chapter's URL. Deuterocanonical chapters open in a fixed edition in any
 * app that can open here, so the translation never causes a substitution for them.
 */
export const getReadingLink = (
  app: string | undefined,
  version: string | undefined,
  bookIndex: number,
  chapterIndex: number,
  platform: ReadingPlatform,
): ReadingLink => {
  let target = resolveReadingTarget(app, version, platform);
  if (Bible.isDeuterocanonical(bookIndex) && target.substitution && target.substitution.reason !== 'app-unavailable-on-platform') {
    target = { app: target.substitution.requestedApp, version: target.substitution.requestedVersion };
  }
  return { ...target, url: getAppReadingUrl(target.app, target.version, bookIndex, chapterIndex) };
};

export const bibleAppNames = Object.fromEntries(
  Object.entries(bibleApps).map(([key, def]) => [key, def.name]),
) as Record<BibleApp, string>;

export const bibleAppOptions = Object.entries(bibleAppNames).map(([value, text]) => ({ text, value }));
