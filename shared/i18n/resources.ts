import type en from './locales/en/index.ts';

/** The message catalog's shape, derived from the English JSON files so no hand-kept type can drift. */
export type Resources = typeof en;
export type Namespace = keyof Resources;
