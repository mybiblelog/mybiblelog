import { describe, it, expect } from 'vitest';
import { applySettingsUpdate, createDefaultUserSettings, normalizeServerSettings } from './settings.js';

const defaults = createDefaultUserSettings({ preferredBibleApp: 'BIBLEGATEWAY', preferredBibleVersion: 'NASB2020' });

describe('applySettingsUpdate', () => {
  it('applies set fields and leaves the original untouched', () => {
    const next = applySettingsUpdate(defaults, { dailyVerseCountGoal: 50, locale: 'de' });
    expect(next).toMatchObject({ dailyVerseCountGoal: 50, locale: 'de', startPage: 'start' });
    expect(defaults.dailyVerseCountGoal).toBe(0);
  });

  it('skips undefined fields and unknown keys', () => {
    const next = applySettingsUpdate(defaults, { lookBackDate: undefined, bogus: 1 } as never);
    expect(next).toEqual(defaults);
  });

  it('applies falsy values that are set', () => {
    const withGoal = applySettingsUpdate(defaults, { dailyVerseCountGoal: 10, includeDeuterocanonical: true });
    expect(applySettingsUpdate(withGoal, { dailyVerseCountGoal: 0, includeDeuterocanonical: false }))
      .toMatchObject({ dailyVerseCountGoal: 0, includeDeuterocanonical: false });
  });
});

describe('normalizeServerSettings', () => {
  it('keeps known values and drops unsent fields', () => {
    expect(normalizeServerSettings({ lookBackDate: '2026-01-01', preferredBibleVersion: 'ESV' }))
      .toEqual({ lookBackDate: '2026-01-01', preferredBibleVersion: 'ESV' });
  });

  it('drops an unknown Bible version', () => {
    expect(normalizeServerSettings({ preferredBibleVersion: 'BOGUS', dailyVerseCountGoal: 5 }))
      .toEqual({ dailyVerseCountGoal: 5 });
  });
});
