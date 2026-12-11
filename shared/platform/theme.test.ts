import { describe, it, expect } from 'vitest';
import { isThemeMode, normalizeThemeMode, resolveTheme } from './theme.js';

describe('theme mode helpers', () => {
  it('recognizes only the three modes', () => {
    expect(isThemeMode('dark')).toBe(true);
    expect(isThemeMode('purple')).toBe(false);
    expect(isThemeMode(undefined)).toBe(false);
  });

  it('normalizes unknown values to system', () => {
    expect(normalizeThemeMode('light')).toBe('light');
    expect(normalizeThemeMode('purple')).toBe('system');
  });

  it('resolves system mode against the system theme', () => {
    expect(resolveTheme('system', 'dark')).toBe('dark');
    expect(resolveTheme('system', null)).toBe('light');
    expect(resolveTheme('light', 'dark')).toBe('light');
  });
});
