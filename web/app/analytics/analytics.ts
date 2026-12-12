import type { AnalyticsEventName, AnalyticsEvents, AnalyticsUserProperties } from './events';

/**
 * A destination for analytics events (GA4 today, Amplitude later). Sinks get
 * untyped payloads; type safety lives in `Analytics.track`.
 */
export interface AnalyticsSink {
  name: string;
  track(event: string, properties: Record<string, unknown>): void;
  setUserProperties(properties: Record<string, unknown>): void;
}

export interface Analytics {
  track<E extends AnalyticsEventName>(event: E, properties: AnalyticsEvents[E]): void;
  setUserProperties(properties: AnalyticsUserProperties): void;
}

/**
 * Fans each call out to every sink. A sink that throws (blocked script, SDK
 * bug) is skipped so analytics can never break the user-facing action that
 * triggered it.
 */
export function createAnalytics(sinks: AnalyticsSink[]): Analytics {
  const each = (fn: (sink: AnalyticsSink) => void) => {
    for (const sink of sinks) {
      try {
        fn(sink);
      }
      catch {
        // Swallow: analytics failures must not affect the app.
      }
    }
  };

  return {
    track(event, properties) {
      each(sink => sink.track(event, properties as Record<string, unknown>));
    },
    setUserProperties(properties) {
      each(sink => sink.setUserProperties(properties as Record<string, unknown>));
    },
  };
}

export const noopAnalytics: Analytics = createAnalytics([]);
