export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_MODES: readonly ThemeMode[] = ['system', 'light', 'dark'];

export const isThemeMode = (value: unknown): value is ThemeMode =>
  typeof value === 'string' && (THEME_MODES as readonly string[]).includes(value);

/** A stored or user-supplied theme mode, or `'system'` when it isn't one. */
export const normalizeThemeMode = (value: unknown): ThemeMode => (isThemeMode(value) ? value : 'system');

/** The concrete scheme to render: the explicit mode, or the system's when `'system'`. */
export const resolveTheme = (mode: ThemeMode, systemTheme: string | null | undefined): ResolvedTheme => {
  if (mode !== 'system') { return mode; }
  return systemTheme === 'dark' ? 'dark' : 'light';
};
