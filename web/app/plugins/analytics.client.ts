import { createAnalytics, type AnalyticsSink } from '~/analytics/analytics';
import { createGa4Sink } from '~/analytics/sinks/ga4';
import { createConsoleSink } from '~/analytics/sinks/console';
import { useAuthStore } from '~/stores/auth';

// Builds the app's analytics client (see app/analytics/) and provides it as
// `$analytics`; read it through `useAnalytics()`. With no GA measurement id
// there is no GA sink, so nothing is sent (matching dev and e2e behavior).
//
// Also sends GA4 `page_view` events on route change, after the page title has
// updated. `send_page_view` is disabled in nuxt.config.ts to avoid duplicates.
export default defineNuxtPlugin((nuxtApp) => {
  const sinks: AnalyticsSink[] = [];
  if (useRuntimeConfig().public.gtag?.id) {
    const { gtag } = useGtag();
    // nuxt-gtag types gtag as an overload set keyed on GA's own event names;
    // the sink only ever calls the 'event' and 'set' forms with custom params.
    sinks.push(createGa4Sink(gtag as (...args: unknown[]) => void));
  }
  if (import.meta.dev) {
    sinks.push(createConsoleSink());
  }
  const analytics = createAnalytics(sinks);

  // Keep user properties current so every report can be split by them.
  const authStore = useAuthStore();
  const i18n = nuxtApp.$i18n as { locale: { value: string } };
  watch(
    () => [authStore.loggedIn, i18n.locale.value] as const,
    ([loggedIn, locale]) => analytics.setUserProperties({ logged_in: loggedIn, locale }),
    { immediate: true },
  );

  // `page:finish` fires once new page renders, but useHead's title watcher
  // still updates document.title on the next tick.
  // Read it after `nextTick()` to get the new route's title.
  nuxtApp.hook('page:finish', () => {
    nextTick(() => {
      analytics.track('page_view', {
        page_path: useRoute().fullPath,
        page_title: document.title,
      });
    });
  });

  return { provide: { analytics } };
});
