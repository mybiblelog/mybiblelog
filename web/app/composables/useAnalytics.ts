import { noopAnalytics, type Analytics } from '~/analytics/analytics';

/**
 * The app's analytics client. On the server, or anywhere the client plugin
 * hasn't run, this is a no-op, so callers never need to guard.
 */
export function useAnalytics(): Analytics {
  const { $analytics } = useNuxtApp() as { $analytics?: Analytics };
  return $analytics ?? noopAnalytics;
}
