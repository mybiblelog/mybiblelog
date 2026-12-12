import { describe, expect, it, vi } from 'vitest';
import { createAnalytics, noopAnalytics, type AnalyticsSink } from '~/analytics/analytics';
import { createGa4Sink } from '~/analytics/sinks/ga4';
import { useAnalytics } from '~/composables/useAnalytics';

const makeSink = (name = 'test'): AnalyticsSink & { track: ReturnType<typeof vi.fn>; setUserProperties: ReturnType<typeof vi.fn> } => ({
  name,
  track: vi.fn(),
  setUserProperties: vi.fn(),
});

describe('createAnalytics', () => {
  it('sends each event and user property update to every sink', () => {
    const a = makeSink('a');
    const b = makeSink('b');
    const analytics = createAnalytics([a, b]);

    analytics.track('log_entry_created', { verse_count: 31, is_first: true });
    analytics.setUserProperties({ locale: 'de', logged_in: true });

    for (const sink of [a, b]) {
      expect(sink.track).toHaveBeenCalledWith('log_entry_created', { verse_count: 31, is_first: true });
      expect(sink.setUserProperties).toHaveBeenCalledWith({ locale: 'de', logged_in: true });
    }
  });

  it('keeps going when a sink throws, and never throws itself', () => {
    const broken = makeSink('broken');
    broken.track.mockImplementation(() => { throw new Error('blocked'); });
    const ok = makeSink('ok');
    const analytics = createAnalytics([broken, ok]);

    expect(() => analytics.track('onboarding_completed', {})).not.toThrow();
    expect(ok.track).toHaveBeenCalledWith('onboarding_completed', {});
  });
});

describe('createGa4Sink', () => {
  it('maps events and user properties onto gtag commands', () => {
    const gtag = vi.fn();
    const sink = createGa4Sink(gtag);

    sink.track('email_verified', { via: 'code' });
    sink.setUserProperties({ locale: 'en' });

    expect(gtag).toHaveBeenNthCalledWith(1, 'event', 'email_verified', { via: 'code' });
    expect(gtag).toHaveBeenNthCalledWith(2, 'set', 'user_properties', { locale: 'en' });
  });
});

describe('useAnalytics', () => {
  it('falls back to a no-op client when the plugin has not provided one', () => {
    expect(useAnalytics()).toBe(noopAnalytics);
  });

  it('returns the client the plugin provided', () => {
    const provided = createAnalytics([]);
    vi.stubGlobal('useNuxtApp', () => ({ $analytics: provided }));
    expect(useAnalytics()).toBe(provided);
  });
});
