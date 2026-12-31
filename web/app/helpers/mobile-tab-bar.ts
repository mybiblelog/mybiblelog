import type { RouteNamedMapI18n } from 'vue-router/auto-routes';

/**
 * Phone bottom tab bar destinations, mirroring the native app's tabs
 * (mobile/app/(tabs)/_layout.tsx). `routes` are the base route names (no
 * locale suffix) that light up each tab, so sub-pages keep their section's
 * tab active: a single book under Bible, tags under Notes, and so on.
 */
export type MobileTabKey = 'today' | 'bible' | 'checklist' | 'notes' | 'settings';

export interface MobileTab {
  key: MobileTabKey;
  to: keyof RouteNamedMapI18n;
  routes: readonly string[];
  routePrefix?: string;
}

export const MOBILE_TABS: readonly MobileTab[] = [
  { key: 'today', to: 'today', routes: ['today'] },
  { key: 'bible', to: 'books', routes: ['books', 'books-book', 'progress'] },
  { key: 'checklist', to: 'checklist', routes: ['checklist'] },
  { key: 'notes', to: 'notes', routes: ['notes', 'tags'] },
  { key: 'settings', to: 'settings', routes: ['settings'], routePrefix: 'settings-' },
];

export function activeMobileTab(routeBaseName: string | undefined | null): MobileTabKey | null {
  if (!routeBaseName) { return null; }
  const tab = MOBILE_TABS.find(t =>
    t.routes.includes(routeBaseName) || (t.routePrefix && routeBaseName.startsWith(t.routePrefix)));
  return tab?.key ?? null;
}

/**
 * The bar is app navigation: it shows for signed-in users everywhere except
 * the onboarding wizard, which is a linear flow with its own Back/Next.
 */
export function isMobileTabBarVisible(loggedIn: boolean, routeBaseName: string | undefined | null): boolean {
  return loggedIn && routeBaseName !== 'start';
}
