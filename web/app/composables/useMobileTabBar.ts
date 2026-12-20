import { activeMobileTab, isMobileTabBarVisible } from '~/helpers/mobile-tab-bar';
import { useAuthStore } from '~/stores/auth';

/** Whether the phone tab bar shows on the current route, and which tab is active. */
export function useMobileTabBar() {
  const route = useRoute();
  const getRouteBaseName = useRouteBaseName();
  const authStore = useAuthStore();

  const routeBaseName = computed(() => getRouteBaseName(route) ?? null);

  return {
    visible: computed(() => isMobileTabBarVisible(authStore.loggedIn, routeBaseName.value)),
    activeTab: computed(() => activeMobileTab(routeBaseName.value)),
  };
}
