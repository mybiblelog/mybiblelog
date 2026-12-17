import {
  Bible,
  BibleVersions,
  bibleVersions,
  HELLOAO_DEFAULT_TRANSLATION_ID,
  HELLOAO_DEUTEROCANONICAL_TRANSLATION_ID,
} from '@mybiblelog/shared';

export { HELLOAO_DEFAULT_TRANSLATION_ID, HELLOAO_DEUTEROCANONICAL_TRANSLATION_ID };

/**
 * Translation ids for https://bible.helloao.org/api/{id}/{USFM}/{chapter}.json
 * (see GET /api/available_translations.json). Where helloao has no matching
 * text, we use a close substitute or English {@link HELLOAO_DEFAULT_TRANSLATION_ID}.
 *
 * The id for each version lives alongside its other provider codes in
 * `shared/bible/translations.ts` so it can't drift out of sync with the rest
 * of that translation's data.
 */
export const getHelloaoTranslationId = (version: keyof typeof BibleVersions, bookIndex?: number): string => {
  if (bookIndex !== undefined && Bible.isDeuterocanonical(bookIndex)) {
    return HELLOAO_DEUTEROCANONICAL_TRANSLATION_ID;
  }
  return bibleVersions[version]?.helloaoId ?? HELLOAO_DEFAULT_TRANSLATION_ID;
};

/**
 * Whether {@link getHelloaoTranslationId} serves a different text than the
 * requested version for this book. Deuterocanonical books always use the KJV
 * + Apocrypha text, which is a stand-in for every version except the KJV.
 */
export const isHelloaoSubstitute = (version: keyof typeof BibleVersions, bookIndex?: number): boolean => {
  if (bookIndex !== undefined && Bible.isDeuterocanonical(bookIndex)) {
    return version !== BibleVersions.KJV;
  }
  const def = bibleVersions[version];
  if (!def) {
    return true;
  }
  return def.helloaoId === HELLOAO_DEFAULT_TRANSLATION_ID || def.helloaoSubstitute === true;
};
