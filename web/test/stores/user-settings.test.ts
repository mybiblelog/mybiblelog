import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useUserSettingsStore } from '~/stores/user-settings';

beforeEach(() => setActivePinia(createPinia()));

describe('user-settings store', () => {
  it('applySettingsUpdate only applies provided fields', () => {
    const store = useUserSettingsStore();
    const before = { ...store.settings };
    store.applySettingsUpdate({ dailyVerseCountGoal: 25, startPage: 'today' });
    expect(store.settings.dailyVerseCountGoal).toBe(25);
    expect(store.settings.startPage).toBe('today');
    // Untouched fields keep their defaults.
    expect(store.settings.preferredBibleVersion).toBe(before.preferredBibleVersion);
  });

  it('applySettingsUpdate persists legitimate falsy values instead of dropping them', () => {
    const store = useUserSettingsStore();
    store.applySettingsUpdate({ dailyVerseCountGoal: 25, lookBackDate: '2026-01-01' });

    store.applySettingsUpdate({ dailyVerseCountGoal: 0, lookBackDate: '' });

    expect(store.settings.dailyVerseCountGoal).toBe(0);
    expect(store.settings.lookBackDate).toBe('');
  });

  it('updateSettings persists then applies and returns true on success', async () => {
    const patch = vi.fn().mockResolvedValue({ data: {} });
    vi.stubGlobal('useNuxtApp', () => ({ $http: { patch } }));
    const store = useUserSettingsStore();

    const ok = await store.updateSettings({ dailyVerseCountGoal: 40 });

    expect(ok).toBe(true);
    expect(patch).toHaveBeenCalledTimes(1);
    expect(store.settings.dailyVerseCountGoal).toBe(40);
  });

  it('updateSettings returns false and does not apply on failure', async () => {
    vi.stubGlobal('useNuxtApp', () => ({ $http: { patch: vi.fn().mockRejectedValue(new Error('boom')) } }));
    const store = useUserSettingsStore();

    const ok = await store.updateSettings({ dailyVerseCountGoal: 40 });

    expect(ok).toBe(false);
    expect(store.settings.dailyVerseCountGoal).toBe(0);
  });

  it('loadServerSettings applies whitelisted fields from the response', async () => {
    vi.stubGlobal('useNuxtApp', () => ({
      $http: { get: vi.fn().mockResolvedValue({ data: { dailyVerseCountGoal: 12, startPage: 'calendar', bogus: 'ignored' } }) },
    }));
    const store = useUserSettingsStore();

    await store.loadServerSettings();

    expect(store.settings.dailyVerseCountGoal).toBe(12);
    expect(store.settings.startPage).toBe('calendar');
    expect(store.isLoaded).toBe(true);
    expect((store.settings as Record<string, unknown>).bogus).toBeUndefined();
  });

  it('getReadingUrl returns a reading url string for a chapter', () => {
    const store = useUserSettingsStore();
    const url = store.getReadingUrl(1, 1);
    expect(typeof url).toBe('string');
    expect(url.length).toBeGreaterThan(0);
  });

  it('loadServerSettings takes the reading app from the server', async () => {
    vi.stubGlobal('useNuxtApp', () => ({
      $http: {
        get: vi.fn().mockResolvedValue({ data: { preferredBibleVersion: 'NIV', preferredBibleApp: 'LOGOS' } }),
        patch: vi.fn(),
      },
    }));
    const store = useUserSettingsStore();
    store.applySettingsUpdate({ preferredBibleApp: 'BIBLEGATEWAY' });

    await store.loadServerSettings();

    expect(store.settings.preferredBibleApp).toBe('LOGOS');
  });

  it('loadServerSettings uploads an app chosen on this device before the server stored it', async () => {
    const patch = vi.fn().mockResolvedValue({ data: {} });
    vi.stubGlobal('useNuxtApp', () => ({
      $http: { get: vi.fn().mockResolvedValue({ data: { preferredBibleVersion: 'NIV', preferredBibleApp: null } }), patch },
    }));
    const store = useUserSettingsStore();
    store.applySettingsUpdate({ preferredBibleApp: 'BLUELETTERBIBLE' });

    await store.loadServerSettings();

    expect(store.settings.preferredBibleApp).toBe('BLUELETTERBIBLE');
    expect(patch).toHaveBeenCalledWith('/api/settings', { settings: { preferredBibleApp: 'BLUELETTERBIBLE' } });
  });

  it('updateSettings sends the reading app to the server', async () => {
    const patch = vi.fn().mockResolvedValue({ data: {} });
    vi.stubGlobal('useNuxtApp', () => ({ $http: { patch } }));
    const store = useUserSettingsStore();

    await store.updateSettings({ preferredBibleApp: 'BIBLECOM', preferredBibleVersion: 'KRV' });

    expect(patch.mock.calls[0]![1].settings).toMatchObject({ preferredBibleApp: 'BIBLECOM', preferredBibleVersion: 'KRV' });
    expect(store.settings.preferredBibleApp).toBe('BIBLECOM');
  });

  it('getReadingLink keeps the translation and reports a substitution for an unsupported pair', () => {
    const store = useUserSettingsStore();
    store.applySettingsUpdate({ preferredBibleApp: 'BLUELETTERBIBLE', preferredBibleVersion: 'NABRE' });

    const link = store.getReadingLink(43, 3);

    expect(link.version).toBe('NABRE');
    expect(link.app).toBe('BIBLEGATEWAY');
    expect(link.substitution?.reason).toBe('version-unsupported');
    expect(store.getReadingUrl(43, 3)).toBe(link.url);
  });
});
