import type { AnalyticsSink } from '../analytics';

type Gtag = (...args: unknown[]) => void;

/** Sends events to Google Analytics 4 through nuxt-gtag's `gtag` function. */
export function createGa4Sink(gtag: Gtag): AnalyticsSink {
  return {
    name: 'ga4',
    track(event, properties) {
      gtag('event', event, properties);
    },
    setUserProperties(properties) {
      gtag('set', 'user_properties', properties);
    },
  };
}
