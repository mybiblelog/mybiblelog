import type en from './locales/en/index.js';

/**
 * The message catalog's shape, derived from the English JSON files. It types
 * vue-i18n's `DefineLocaleMessage` on web today and can type react-i18next's
 * `CustomTypeOptions['resources']` later, so there is no separate hand-kept
 * type to drift.
 */
export type Resources = typeof en;
export type Namespace = keyof Resources;

export const namespaces = ['admin', 'auth', 'bible', 'calendar', 'common', 'content', 'errors', 'feedback', 'insights', 'layout', 'log', 'notes', 'progress', 'reading', 'settings', 'today'] as const satisfies readonly Namespace[];
