import { getEmailVerificationStatus } from '@mybiblelog/shared';
import { useAuthStore } from '~/stores/auth';
import { useAppInitStore } from '~/stores/app-init';
import { useThemeStore } from '~/stores/theme';

export default defineNuxtPlugin(async () => {
  const { cookie } = useRequestHeaders(['cookie']);
  const themeStore = useThemeStore();
  themeStore.initFromCookie(cookie ?? '');

  const authStore = useAuthStore();
  if (cookie?.includes('auth_token=')) {
    try {
      await authStore.refreshUser();
    }
    catch {
      authStore.setUser(null);
    }
  }

  // The API refuses user data past the verification deadline; the auth
  // middleware sends these users to verify-account instead.
  if (authStore.loggedIn && getEmailVerificationStatus(authStore.user) !== 'overdue') {
    const appInitStore = useAppInitStore();
    await appInitStore.loadUserData();
  }
});
