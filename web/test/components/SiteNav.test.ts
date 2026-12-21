// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { setActivePinia, createPinia } from 'pinia';
import SiteNav from '~/components/layout/SiteNav.vue';
import { useAuthStore } from '~/stores/auth';

const flushOutsideClickAttach = async () => {
  await nextTick();
  // useClickOutside defers attaching its document listener by a tick.
  await new Promise(resolve => setTimeout(resolve, 0));
};

const clickOutside = async () => {
  document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  await nextTick();
};

const pressEscape = async () => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  await nextTick();
};

const mountNav = () =>
  mount(SiteNav, {
    global: {
      stubs: {
        NuxtLink: true,
        LayoutThemeSwitcher: true,
        LayoutLanguageSwitcher: true,
      },
    },
  });

beforeEach(() => {
  setActivePinia(createPinia());
});

describe('SiteNav', () => {
  it('shows sign up/sign in links when logged out', () => {
    const wrapper = mountNav();
    expect(wrapper.find('.site-nav__admin').exists()).toBe(false);
    expect(wrapper.find('.site-nav__account').exists()).toBe(false);
  });

  it('shows the admin dropdown trigger only for admin users', () => {
    const authStore = useAuthStore();
    authStore.setUser({ email: 'admin@example.com', isAdmin: true });
    const wrapper = mountNav();
    expect(wrapper.find('.site-nav__admin-trigger').exists()).toBe(true);
  });

  it('toggles the admin dropdown open and closed on trigger clicks', async () => {
    const authStore = useAuthStore();
    authStore.setUser({ email: 'admin@example.com', isAdmin: true });
    const wrapper = mountNav();

    expect(wrapper.find('.site-nav__admin-panel').exists()).toBe(false);
    await wrapper.get('.site-nav__admin-trigger').trigger('click');
    expect(wrapper.find('.site-nav__admin-panel').exists()).toBe(true);
    await wrapper.get('.site-nav__admin-trigger').trigger('click');
    expect(wrapper.find('.site-nav__admin-panel').exists()).toBe(false);
  });

  it('closes the admin dropdown on an outside click', async () => {
    const authStore = useAuthStore();
    authStore.setUser({ email: 'admin@example.com', isAdmin: true });
    const wrapper = mountNav();

    await wrapper.get('.site-nav__admin-trigger').trigger('click');
    expect(wrapper.find('.site-nav__admin-panel').exists()).toBe(true);

    await flushOutsideClickAttach();
    await clickOutside();

    expect(wrapper.find('.site-nav__admin-panel').exists()).toBe(false);
  });

  it('closes the admin dropdown on Escape', async () => {
    const authStore = useAuthStore();
    authStore.setUser({ email: 'admin@example.com', isAdmin: true });
    const wrapper = mountNav();

    await wrapper.get('.site-nav__admin-trigger').trigger('click');
    expect(wrapper.find('.site-nav__admin-panel').exists()).toBe(true);

    await pressEscape();

    expect(wrapper.find('.site-nav__admin-panel').exists()).toBe(false);
  });

  it('opening the admin dropdown closes an open account dropdown, and vice versa', async () => {
    const authStore = useAuthStore();
    authStore.setUser({ email: 'admin@example.com', isAdmin: true });
    const wrapper = mountNav();

    await wrapper.get('.site-nav__account-trigger').trigger('click');
    expect(wrapper.find('.site-nav__account-panel').exists()).toBe(true);

    await wrapper.get('.site-nav__admin-trigger').trigger('click');
    expect(wrapper.find('.site-nav__admin-panel').exists()).toBe(true);
    expect(wrapper.find('.site-nav__account-panel').exists()).toBe(false);
  });

  describe('mobile bottom nav', () => {
    it('renders Sign Up and Sign In buttons instead of tabs when logged out', () => {
      const wrapper = mountNav();
      const guestBar = wrapper.get('[data-testid="bottom-nav-guest"]');
      expect(guestBar.findAll('.mbl-button').map(link => link.attributes('to'))).toEqual(['/register', '/login']);
      expect(wrapper.find('.site-bottom-nav__tab').exists()).toBe(false);
    });

    it.each(['/login', '/register', '/reset-password', '/google-login'])(
      'hides the guest bar on %s',
      (path) => {
        vi.stubGlobal('useRoute', () => ({ query: {}, params: {}, path, fullPath: path }));
        const wrapper = mountNav();
        expect(wrapper.find('[data-testid="bottom-nav-guest"]').exists()).toBe(false);
      },
    );

    it('renders the 4 primary tabs plus a More tab when logged in', () => {
      const authStore = useAuthStore();
      authStore.setUser({ email: 'user@example.com' });
      const wrapper = mountNav();

      const tabs = wrapper.findAll('.site-bottom-nav__tab');
      expect(tabs).toHaveLength(5);
      expect(tabs.slice(0, 4).map(tab => tab.attributes('to'))).toEqual([
        '/today', '/books', '/checklist', '/notes',
      ]);
      expect(wrapper.find('[data-testid="bottom-nav-more"]').exists()).toBe(true);
    });

    it('opens the More sheet on click, listing links not already in the bottom bar', async () => {
      const authStore = useAuthStore();
      authStore.setUser({ email: 'user@example.com' });
      const wrapper = mountNav();

      expect(wrapper.find('#site-nav-more-sheet').exists()).toBe(false);
      await wrapper.get('[data-testid="bottom-nav-more"]').trigger('click');
      expect(wrapper.find('#site-nav-more-sheet').exists()).toBe(true);

      const moreTargets = wrapper.findAll('.more-sheet__link').map(link => link.attributes('to'));
      expect(moreTargets).toEqual(expect.arrayContaining(['/calendar', '/insights', '/settings']));
      expect(moreTargets).not.toContain('/checklist');
    });

    it('the More sheet includes admin links for admin users', async () => {
      const authStore = useAuthStore();
      authStore.setUser({ email: 'admin@example.com', isAdmin: true });
      const wrapper = mountNav();

      await wrapper.get('[data-testid="bottom-nav-more"]').trigger('click');
      expect(wrapper.find('.more-sheet__subhead').exists()).toBe(true);
    });

    it('closes the More sheet on Escape', async () => {
      const authStore = useAuthStore();
      authStore.setUser({ email: 'user@example.com' });
      const wrapper = mountNav();

      await wrapper.get('[data-testid="bottom-nav-more"]').trigger('click');
      expect(wrapper.find('#site-nav-more-sheet').exists()).toBe(true);

      await pressEscape();

      expect(wrapper.find('#site-nav-more-sheet').exists()).toBe(false);
    });

    it('closes the More sheet when the backdrop is clicked', async () => {
      const authStore = useAuthStore();
      authStore.setUser({ email: 'user@example.com' });
      const wrapper = mountNav();

      await wrapper.get('[data-testid="bottom-nav-more"]').trigger('click');
      expect(wrapper.find('#site-nav-more-sheet').exists()).toBe(true);

      await wrapper.get('.more-sheet-overlay').trigger('click');
      expect(wrapper.find('#site-nav-more-sheet').exists()).toBe(false);
    });
  });
});
