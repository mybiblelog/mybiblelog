<template>
  <nav class="site-nav no-print" role="navigation" aria-label="main navigation">
    <div class="site-nav__bar">
      <div class="site-nav__inner">
        <div class="site-nav__mobile-head">
          <div class="site-nav__mobile-brand">
            <NuxtLink
              class="site-nav__logo"
              :to="localePath(authStore.loggedIn ? 'start' : 'index')"
              aria-label="home"
            >
              <img src="/images/logo.svg" width="28" height="28" alt="">
            </NuxtLink>
            <NuxtLink
              class="site-nav__brand-text"
              :to="localePath(authStore.loggedIn ? 'start' : 'index')"
            >
              {{ $t("my_bible_log") }}
            </NuxtLink>
          </div>
          <div class="site-nav__mobile-actions">
            <LayoutThemeSwitcher variant="toolbar" class="site-nav__theme-mobile" />
            <LayoutLanguageSwitcher variant="toolbar" class="site-nav__locale-mobile" />
          </div>
        </div>

        <div class="site-nav__desktop">
          <div class="site-nav__brand">
            <NuxtLink
              class="site-nav__logo"
              :to="localePath(authStore.loggedIn ? 'start' : 'index')"
              aria-label="home"
            >
              <img src="/images/logo.svg" width="28" height="28" alt="">
            </NuxtLink>
            <NuxtLink
              v-if="!authStore.loggedIn"
              class="site-nav__brand-text"
              :to="localePath('index')"
            >
              {{ $t("my_bible_log") }}
            </NuxtLink>
          </div>

          <div class="site-nav__link-row">
            <template v-for="item in visibleRouteNavItems" :key="item.labelKey">
              <span
                v-if="item.spaceBefore"
                class="site-nav__route-spacer"
                aria-hidden="true"
              />
              <NuxtLink class="site-nav__link" :to="localePath(item.to)">
                {{ t(item.labelKey) }}
              </NuxtLink>
            </template>
            <span
              v-if="authStore.loggedIn"
              class="site-nav__route-spacer"
              aria-hidden="true"
            />
            <div v-if="showAdminNav" ref="adminNavRef" class="site-nav__admin">
              <button
                type="button"
                class="site-nav__link site-nav__admin-trigger"
                :aria-expanded="adminDropdownOpen ? 'true' : 'false'"
                @click="toggleAdminDropdown"
              >
                {{ t("admin") }}
              </button>
              <div
                v-if="adminDropdownOpen"
                class="site-nav__admin-panel"
                role="menu"
                @click="toggleAdminDropdown"
              >
                <NuxtLink
                  v-for="item in ADMIN_CHILD_LINKS"
                  :key="'desk-admin-' + item.labelKey"
                  class="site-nav__admin-item"
                  :to="localePath(item.to)"
                  role="menuitem"
                >
                  {{ t(item.labelKey) }}
                </NuxtLink>
              </div>
            </div>
            <template v-if="authStore.loggedIn">
              <div ref="accountNavRef" class="site-nav__account">
                <button
                  type="button"
                  class="site-nav__link site-nav__account-trigger"
                  :aria-expanded="accountDropdownOpen ? 'true' : 'false'"
                  @click="toggleAccountDropdown"
                >
                  {{ t("account") }}
                </button>
                <div
                  v-if="accountDropdownOpen"
                  class="site-nav__account-panel"
                  role="menu"
                  @click="toggleAccountDropdown"
                >
                  <NuxtLink
                    class="site-nav__account-item"
                    :to="localePath('settings')"
                    role="menuitem"
                  >
                    {{ t("settings") }}
                  </NuxtLink>
                  <NuxtLink
                    class="site-nav__account-item"
                    :to="localePath('feedback')"
                    role="menuitem"
                  >
                    {{ t("give_feedback") }}
                  </NuxtLink>
                  <a
                    class="site-nav__account-item"
                    href="#"
                    role="menuitem"
                    @click.prevent="logout"
                  >{{ t("log_out") }}</a>
                </div>
              </div>
            </template>
            <template v-if="!authStore.loggedIn">
              <span class="site-nav__auth-slot">
                <NuxtLink class="site-nav__link" :to="localePath('register')">
                  {{ t("sign_up") }}
                </NuxtLink>
              </span>
              <span class="site-nav__auth-slot">
                <NuxtLink class="site-nav__link" :to="localePath('login')">
                  {{ t("sign_in") }}
                </NuxtLink>
              </span>
            </template>
            <LayoutThemeSwitcher
              variant="toolbar"
              class="site-nav__theme-desktop"
            />
            <LayoutLanguageSwitcher
              variant="toolbar"
              class="site-nav__locale-desktop"
            />
          </div>
        </div>
      </div>
    </div>

    <!--
      Mobile bottom bar, below the `mbl-nav-mobile` breakpoint. Signed-in users
      get the tab bar; signed-out visitors get Sign Up / Sign In buttons, which
      keeps them out of the top bar so the site title isn't truncated.
    -->
    <div v-if="authStore.loggedIn" class="site-bottom-nav">
      <NuxtLink
        v-for="item in primaryMobileNavItems"
        :key="'bottom-' + item.labelKey"
        class="site-bottom-nav__tab"
        :to="localePath(item.to)"
      >
        <component :is="item.icon" class="site-bottom-nav__icon" width="22px" height="22px" />
        <span class="site-bottom-nav__label">{{ t(item.tabLabelKey) }}</span>
      </NuxtLink>
      <button
        type="button"
        class="site-bottom-nav__tab site-bottom-nav__tab--more"
        :class="{ 'site-bottom-nav__tab--active': moreSheetOpen }"
        data-testid="bottom-nav-more"
        :aria-expanded="moreSheetOpen ? 'true' : 'false'"
        aria-controls="site-nav-more-sheet"
        :aria-label="t('more')"
        @click="toggleMoreSheet"
      >
        <more-icon class="site-bottom-nav__icon" width="22px" height="22px" />
        <span class="site-bottom-nav__label" aria-hidden="true">{{ t('more') }}</span>
      </button>
    </div>
    <div
      v-else-if="!onAuthPage"
      class="site-bottom-nav site-bottom-nav--guest"
      data-testid="bottom-nav-guest"
    >
      <NuxtLink class="mbl-button mbl-button--primary" :to="localePath('register')">
        {{ t("sign_up") }}
      </NuxtLink>
      <NuxtLink class="mbl-button" :to="localePath('login')">
        {{ t("sign_in") }}
      </NuxtLink>
    </div>

    <Transition name="more-sheet-fade">
      <div v-if="moreSheetOpen" class="more-sheet-overlay" aria-hidden="true" @click="closeMoreSheet" />
    </Transition>
    <Transition name="more-sheet-slide">
      <aside
        v-if="moreSheetOpen"
        id="site-nav-more-sheet"
        ref="moreSheetRef"
        class="more-sheet"
        role="dialog"
        aria-modal="true"
        :aria-label="t('more')"
        tabindex="-1"
      >
        <div class="more-sheet__scroll">
          <NuxtLink
            v-for="item in remainingMobileNavItems"
            :key="'more-route-' + item.labelKey"
            class="more-sheet__link"
            :to="localePath(item.to)"
          >
            {{ t(item.labelKey) }}
          </NuxtLink>
          <template v-if="showAdminNav">
            <div class="more-sheet__subhead">
              {{ t("admin") }}
            </div>
            <NuxtLink
              v-for="item in ADMIN_CHILD_LINKS"
              :key="'more-admin-' + item.labelKey"
              class="more-sheet__link more-sheet__link--indent"
              :to="localePath(item.to)"
            >
              {{ t(item.labelKey) }}
            </NuxtLink>
          </template>
          <div class="more-sheet__subhead">
            {{ t("account") }}
          </div>
          <NuxtLink
            class="more-sheet__link more-sheet__link--indent"
            :to="localePath('settings')"
          >
            {{ t("settings") }}
          </NuxtLink>
          <NuxtLink
            class="more-sheet__link more-sheet__link--indent"
            :to="localePath('feedback')"
          >
            {{ t("give_feedback") }}
          </NuxtLink>
          <a
            class="more-sheet__link more-sheet__link--indent"
            href="#"
            role="button"
            @click.prevent="logoutFromMoreSheet"
          >{{ t("log_out") }}</a>
        </div>
      </aside>
    </Transition>
  </nav>
</template>

<script setup lang="ts">
import { useAuthStore } from '~/stores/auth';
import {
  filterVisibleNavItems,
  isAdminNavVisible,
} from '~/helpers/site-nav-visibility';
import TodayIcon from '~/components/svg/TodayIcon.vue';
import BookIcon from '~/components/svg/BookIcon.vue';
import ChecklistIcon from '~/components/svg/ChecklistIcon.vue';
import NotesIcon from '~/components/svg/NotesIcon.vue';
import MoreIcon from '~/components/svg/MoreIcon.vue';

const { t } = useI18n();

const ORDERED_ROUTE_NAV = [
  { labelKey: 'today', to: 'today', authOnly: true, spaceBefore: false },
  { labelKey: 'bible_books', to: 'books', authOnly: true, spaceBefore: false },
  {
    labelKey: 'chapter_checklist',
    to: 'checklist',
    authOnly: true,
    spaceBefore: false,
  },
  { labelKey: 'calendar', to: 'calendar', authOnly: true, spaceBefore: false },
  { labelKey: 'notes', to: 'notes', authOnly: true, spaceBefore: false },
  { labelKey: 'insights', to: 'insights', authOnly: true, spaceBefore: false },
  {
    labelKey: 'about',
    to: { name: 'about-slug', params: { slug: 'overview' } },
    authOnly: false,
    guestOnly: true,
    spaceBefore: true,
  },
] as const;

const ADMIN_CHILD_LINKS = [
  { labelKey: 'users', to: 'admin-users' },
  { labelKey: 'feedback', to: 'admin-feedback' },
  { labelKey: 'engagement', to: 'admin-engagement' },
] as const;

/*
 * Mirrors the mobile app's tab bar. `labelKey` matches ORDERED_ROUTE_NAV so
 * `remainingMobileNavItems` can exclude these from the More sheet;
 * `tabLabelKey` is the shorter label that fits a bottom-bar tab.
 */
const PRIMARY_MOBILE_NAV = [
  { labelKey: 'today', tabLabelKey: 'today', to: 'today', icon: TodayIcon },
  { labelKey: 'bible_books', tabLabelKey: 'tab_bible', to: 'books', icon: BookIcon },
  { labelKey: 'chapter_checklist', tabLabelKey: 'tab_checklist', to: 'checklist', icon: ChecklistIcon },
  { labelKey: 'notes', tabLabelKey: 'notes', to: 'notes', icon: NotesIcon },
] as const;

const authStore = useAuthStore();
const localePath = useLocalePath();
const route = useRoute();

const adminDropdownOpen = ref(false);
const accountDropdownOpen = ref(false);
const moreSheetOpen = ref(false);
const adminNavRef = ref<HTMLElement | null>(null);
const accountNavRef = ref<HTMLElement | null>(null);
const moreSheetRef = ref<HTMLElement | null>(null);

const visibleRouteNavItems = computed(() =>
  filterVisibleNavItems(ORDERED_ROUTE_NAV, authStore.loggedIn),
);

const primaryMobileNavItems = PRIMARY_MOBILE_NAV;

const remainingMobileNavItems = computed(() => {
  const primaryKeys = new Set<string>(PRIMARY_MOBILE_NAV.map(item => item.labelKey));
  return visibleRouteNavItems.value.filter(item => !primaryKeys.has(item.labelKey));
});

const AUTH_PAGE_ROUTES = ['login', 'register', 'reset-password', 'google-login'] as const;

const onAuthPage = computed(() =>
  AUTH_PAGE_ROUTES.some(name => route.path === localePath(name)),
);

const showAdminNav = computed(() =>
  isAdminNavVisible(authStore.loggedIn, authStore.user?.isAdmin),
);

watch(
  () => route.fullPath,
  () => {
    adminDropdownOpen.value = false;
    accountDropdownOpen.value = false;
    moreSheetOpen.value = false;
  },
);

watch(moreSheetOpen, (open) => {
  if (typeof document === 'undefined') {
    return;
  }
  document.body.classList.toggle('site-nav-drawer-open', open);
});

useClickOutside(
  computed(() => (adminDropdownOpen.value ? adminNavRef.value : null)),
  () => {
    adminDropdownOpen.value = false;
  },
);

useClickOutside(
  computed(() => (accountDropdownOpen.value ? accountNavRef.value : null)),
  () => {
    accountDropdownOpen.value = false;
  },
);

const anyMenuOpen = computed(
  () => adminDropdownOpen.value || accountDropdownOpen.value || moreSheetOpen.value,
);

useEscapeKey(() => {
  if (adminDropdownOpen.value) {
    adminDropdownOpen.value = false;
  }
  if (accountDropdownOpen.value) {
    accountDropdownOpen.value = false;
  }
  if (moreSheetOpen.value) {
    closeMoreSheet();
  }
}, anyMenuOpen);

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.body.classList.remove('site-nav-drawer-open');
  }
});

const toggleAdminDropdown = () => {
  adminDropdownOpen.value = !adminDropdownOpen.value;
  if (adminDropdownOpen.value) {
    accountDropdownOpen.value = false;
  }
};
const toggleAccountDropdown = () => {
  accountDropdownOpen.value = !accountDropdownOpen.value;
  if (accountDropdownOpen.value) {
    adminDropdownOpen.value = false;
  }
};

const toggleMoreSheet = () => {
  moreSheetOpen.value = !moreSheetOpen.value;
};
const closeMoreSheet = () => {
  moreSheetOpen.value = false;
};

const logout = async () => {
  await authStore.logout();
};

const logoutFromMoreSheet = async () => {
  closeMoreSheet();
  await authStore.logout();
};
</script>

<style scoped>
.site-nav {
  --site-nav-z-bar: 37;
  --site-nav-z-drawer: 36;
  --site-nav-z-backdrop: 35;

  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: var(--site-nav-z-bar);
}

.site-nav__bar {
  position: relative;
  z-index: calc(var(--site-nav-z-bar) + 1);
  background: var(--mbl-bg);
  border-bottom: 1px solid var(--mbl-border);
}

.site-nav__inner {
  max-width: 1152px;
  margin: 0 auto;
  padding: 0 var(--mbl-space-md);
  min-height: var(--site-nav-height);
  display: flex;
  align-items: center;
}

.site-nav__mobile-head {
  display: none;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: var(--mbl-space-xs);
  padding: var(--mbl-space-xs) 0;
}

.site-nav__mobile-brand {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-sm);
  min-width: 0;
  flex: 1;
}

.site-nav__mobile-brand .site-nav__brand-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.site-nav__mobile-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: var(--mbl-space-3xs);
}

.site-nav__desktop {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: var(--mbl-space-md);
  flex-wrap: nowrap;
  min-height: var(--site-nav-height);
}

.site-nav__brand {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-sm);
  flex-shrink: 0;
}

.site-nav__logo {
  display: inline-flex;
  align-items: center;
  line-height: 0;
  flex-shrink: 0;
}

.site-nav__logo img {
  display: block;
}

.site-nav__brand-text {
  display: inline-block;
  font-weight: 600;
  text-decoration: none;
  background: var(--mbl-site-title-gradient);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}

.site-nav__brand-text:hover,
.site-nav__brand-text:focus-visible {
  filter: brightness(1.08);
}

.site-nav__brand-text:focus {
  outline: none;
}

.site-nav__brand-text:focus-visible {
  outline: 2px solid var(--secondary-color);
  outline-offset: 3px;
  border-radius: var(--mbl-radius-sm);
}

.site-nav__link-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  flex-grow: 1;
  gap: var(--mbl-space-2xs);
  min-width: 0;
}

.site-nav__route-spacer {
  align-self: stretch;
  box-sizing: border-box;
  flex: 1 1 0%;
  min-width: 3rem;
}

.site-nav__link {
  position: relative;
  display: inline-flex;
  align-items: center;
  padding: var(--mbl-space-xs) var(--mbl-space-sm);
  font-size: 0.9375rem;
  color: var(--mbl-text-subtle);
  text-decoration: none;
  background: none;
  border: none;
  cursor: pointer;
  font-family: inherit;
}

.site-nav__link::after {
  content: "";
  position: absolute;
  left: 0.65rem;
  right: 0.65rem;
  bottom: 0.2rem;
  height: 2px;
  border-radius: var(--mbl-radius-pill);
  background: linear-gradient(
    90deg,
    var(--secondary-color),
    var(--tertiary-color)
  );
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform 0.2s ease;
}

.site-nav__link:hover,
.site-nav__link:focus-visible,
.site-nav__link.router-link-active {
  color: var(--mbl-text-stronger);
}

.site-nav__link:hover::after,
.site-nav__link:focus-visible::after {
  transform: scaleX(1);
}

.site-nav__admin,
.site-nav__account {
  position: relative;
  display: inline-flex;
}

.site-nav__admin-trigger::after,
.site-nav__account-trigger::after {
  left: 0.65rem;
  right: 0.65rem;
}

.site-nav__admin-panel,
.site-nav__account-panel {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: var(--mbl-space-3xs);
  min-width: 12rem;
  padding: var(--mbl-space-xs) 0;
  background: var(--mbl-bg);
  border: 1px solid var(--mbl-border);
  border-radius: var(--mbl-radius-md);
  box-shadow: var(--mbl-shadow-popover);
}

.site-nav__admin-item,
.site-nav__account-item {
  display: block;
  padding: var(--mbl-space-xs) var(--mbl-space-md);
  font-size: 0.9375rem;
  color: var(--mbl-text-subtle);
  text-decoration: none;
}

.site-nav__admin-item:hover,
.site-nav__admin-item:focus-visible,
.site-nav__account-item:hover,
.site-nav__account-item:focus-visible {
  background: var(--mbl-bg-hover-light);
  color: var(--mbl-text-stronger);
}

.site-nav__theme-desktop {
  flex-shrink: 0;
  margin-left: var(--mbl-space-2xs);
}

.site-nav__locale-desktop {
  flex-shrink: 0;
  margin-left: var(--mbl-space-3xs);
}

.site-nav__auth-slot {
  display: contents;
}

.site-nav__icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  margin-top: calc(-1 * var(--mbl-space-2xs));
  margin-bottom: calc(-1 * var(--mbl-space-2xs));
  padding: 0;
  border: none;
  border-radius: var(--mbl-radius-md);
  background: transparent;
  color: var(--mbl-text-strong);
  cursor: pointer;
  transition: var(--transition-hover);
}

.site-nav__icon-btn:hover {
  background: var(--mbl-bg-hover-light);
}

.site-nav__icon-btn:active {
  background: var(--mbl-bg-hover-strong);
}

.site-nav__icon-btn:focus {
  outline: none;
}

.site-nav__icon-btn:focus-visible {
  outline: 2px solid var(--secondary-color);
  outline-offset: 2px;
}

/*
 * Mobile bottom tab bar: fixed to the viewport bottom, evenly spaced
 * icon+label tabs styled like a native app's tab bar. Only mounted below the
 * `mbl-nav-mobile` breakpoint (see the mixin at the bottom of this block) —
 * the desktop top nav is untouched above it.
 */
.site-bottom-nav {
  display: none;
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: var(--site-nav-z-bar);
  align-items: stretch;
  justify-content: space-between;
  height: var(--mbl-bottom-nav-height);
  padding-bottom: var(--mbl-bottom-nav-safe-bottom);
  background: var(--mbl-bg);
  border-top: 1px solid var(--mbl-border);
  box-shadow: var(--mbl-shadow-panel);
}

.site-bottom-nav--guest {
  align-items: center;
  gap: var(--mbl-space-xs);
  padding-inline: var(--mbl-page-gutter);
}

.site-bottom-nav--guest .mbl-button {
  flex: 1 1 0%;
}

.site-bottom-nav__tab {
  display: flex;
  flex: 1 1 0%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--mbl-space-3xs);
  min-width: 0;
  padding: var(--mbl-space-2xs) var(--mbl-space-3xs);
  border: none;
  background: none;
  color: var(--mbl-text-subtle);
  text-decoration: none;
  font-family: inherit;
  cursor: pointer;
}

.site-bottom-nav__tab:hover,
.site-bottom-nav__tab:focus-visible,
.site-bottom-nav__tab.router-link-active,
.site-bottom-nav__tab--active {
  color: var(--mbl-link);
}

.site-bottom-nav__tab:focus {
  outline: none;
}

.site-bottom-nav__tab:focus-visible {
  outline: 2px solid var(--secondary-color);
  outline-offset: -2px;
  border-radius: var(--mbl-radius-sm);
}

.site-bottom-nav__icon {
  flex-shrink: 0;
}

.site-bottom-nav__label {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.6875rem;
  line-height: 1;
}

.more-sheet-overlay {
  position: fixed;
  inset: 0;
  z-index: var(--site-nav-z-backdrop);
  background: var(--mbl-overlay-35);
}

.more-sheet {
  position: fixed;
  left: 0;
  right: 0;
  bottom: var(--mbl-bottom-nav-clearance);
  z-index: var(--site-nav-z-drawer);
  max-height: calc(100vh - var(--site-nav-height) - var(--mbl-bottom-nav-clearance));
  background: var(--mbl-bg);
  box-shadow: var(--mbl-shadow-panel);
  border-top-left-radius: var(--mbl-radius-sheet);
  border-top-right-radius: var(--mbl-radius-sheet);
  outline: none;
}

.more-sheet__scroll {
  display: flex;
  flex-direction: column;
  padding: var(--mbl-space-md) 0 var(--mbl-space-lg);
  max-height: calc(100vh - var(--site-nav-height) - var(--mbl-bottom-nav-clearance));
  overflow-y: auto;
}

.more-sheet__link {
  padding: var(--mbl-space-sm) var(--mbl-space-lg);
  font-size: 1rem;
  color: var(--mbl-text-strong);
  text-decoration: none;
  border: none;
  background: none;
  width: 100%;
  text-align: left;
  font-family: inherit;
  cursor: pointer;
}

.more-sheet__link:hover,
.more-sheet__link:focus-visible,
.more-sheet__link.router-link-active {
  background: var(--mbl-bg-hover-light);
  color: var(--mbl-text-stronger);
}

.more-sheet__link:active {
  background: var(--mbl-bg-hover-strong);
  color: var(--mbl-text-stronger);
}

.more-sheet__link--indent {
  padding-left: var(--mbl-space-2xl);
  font-size: 0.9375rem;
}

.more-sheet__subhead {
  padding: var(--mbl-space-sm) var(--mbl-space-lg) var(--mbl-space-2xs);
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--mbl-text-subtle);
}

.more-sheet-fade-enter-active,
.more-sheet-fade-leave-active {
  transition: opacity 0.2s ease;
}

.more-sheet-fade-enter-from,
.more-sheet-fade-leave-to {
  opacity: 0;
}

.more-sheet-slide-enter-active,
.more-sheet-slide-leave-active {
  transition: transform 0.28s ease, opacity 0.28s ease;
}

.more-sheet-slide-enter-from,
.more-sheet-slide-leave-to {
  transform: translateY(100%);
  opacity: 0;
}

@mixin mbl-nav-mobile {
  .site-nav__mobile-head {
    display: flex;
  }

  .site-nav__desktop {
    display: none;
  }

  .site-nav__inner {
    padding: 0 var(--mbl-space-sm);
  }

  .site-bottom-nav {
    display: flex;
  }
}

@mixin mbl-desktop {
  .site-bottom-nav {
    display: none !important;
  }

  .more-sheet-overlay,
  .more-sheet {
    display: none !important;
  }
}

@media (prefers-reduced-motion: reduce) {
  .more-sheet-fade-enter-active,
  .more-sheet-fade-leave-active,
  .more-sheet-slide-enter-active,
  .more-sheet-slide-leave-active {
    transition: none;
  }
}
</style>

<i18n lang="json">
{
  "en": {
    "today": "Today",
    "bible_books": "Bible Books",
    "chapter_checklist": "Chapter Checklist",
    "calendar": "Calendar",
    "log": "Log",
    "notes": "Notes",
    "insights": "Insights",
    "about": "About",
    "account": "Account",
    "settings": "Settings",
    "admin": "Admin",
    "users": "Users",
    "feedback": "Feedback",
    "give_feedback": "Give Feedback",
    "engagement": "Engagement",
    "log_out": "Log Out",
    "sign_up": "Sign Up",
    "sign_in": "Sign In",
    "more": "More",
    "tab_bible": "Bible",
    "tab_checklist": "Checklist"
  },
  "de": {
    "today": "Heute",
    "bible_books": "Bibelbücher",
    "chapter_checklist": "Kapitel Checkliste",
    "calendar": "Kalender",
    "log": "Journal",
    "notes": "Notizen",
    "insights": "Einblicke",
    "about": "Über",
    "account": "Konto",
    "settings": "Einstellungen",
    "admin": "Administrator",
    "users": "Benutzer",
    "feedback": "Feedback",
    "give_feedback": "Feedback geben",
    "engagement": "Engagement",
    "log_out": "Abmelden",
    "sign_up": "Registrieren",
    "sign_in": "Anmelden",
    "more": "Mehr",
    "tab_bible": "Bibel",
    "tab_checklist": "Checkliste"
  },
  "es": {
    "today": "Hoy",
    "bible_books": "Libros Bíblicos",
    "chapter_checklist": "Lista de Capítulos",
    "calendar": "Calendario",
    "log": "Registro",
    "notes": "Notas",
    "insights": "Estadísticas",
    "about": "Acerca de",
    "account": "Cuenta",
    "settings": "Configuración",
    "admin": "Administrador",
    "users": "Usuarios",
    "feedback": "Comentarios",
    "give_feedback": "Dar Comentarios",
    "engagement": "Participación",
    "log_out": "Cerrar sesión",
    "sign_up": "Registrarse",
    "sign_in": "Iniciar sesión",
    "more": "Más",
    "tab_bible": "Biblia",
    "tab_checklist": "Lista"
  },
  "fr": {
    "today": "Aujourd'hui",
    "bible_books": "Livres de la Bible",
    "chapter_checklist": "Liste de Contrôle",
    "calendar": "Calendrier",
    "log": "Journal",
    "notes": "Notes",
    "insights": "Analyses",
    "about": "À Propos",
    "account": "Compte",
    "settings": "Paramètres",
    "admin": "Administrateur",
    "users": "Utilisateurs",
    "feedback": "Retour d'Information",
    "give_feedback": "Donner des Commentaires",
    "engagement": "Engagement",
    "log_out": "Déconnexion",
    "sign_up": "S'inscrire",
    "sign_in": "Se connecter",
    "more": "Plus",
    "tab_bible": "Bible",
    "tab_checklist": "Liste"
  },
  "ko": {
    "today": "오늘의 성경",
    "bible_books": "성경 일람",
    "chapter_checklist": "장별 체크",
    "calendar": "달력",
    "log": "기록",
    "notes": "노트",
    "insights": "통계",
    "about": "소개",
    "account": "계정",
    "settings": "설정",
    "admin": "관리자",
    "users": "사용자",
    "feedback": "피드백",
    "give_feedback": "피드백 보내기",
    "engagement": "참여",
    "log_out": "로그아웃",
    "sign_up": "회원가입",
    "sign_in": "로그인",
    "more": "더보기",
    "tab_bible": "성경",
    "tab_checklist": "체크리스트"
  },
  "pt": {
    "today": "Hoje",
    "bible_books": "Livros da Bíblia",
    "chapter_checklist": "Lista de Capítulos",
    "calendar": "Calendário",
    "log": "Registro",
    "notes": "Notas",
    "insights": "Estatísticas",
    "about": "Sobre",
    "account": "Conta",
    "settings": "Configurações",
    "admin": "Administrador",
    "users": "Usuários",
    "feedback": "Feedback",
    "give_feedback": "Dar Feedback",
    "engagement": "Engajamento",
    "log_out": "Sair",
    "sign_up": "Inscrever-se",
    "sign_in": "Entrar",
    "more": "Mais",
    "tab_bible": "Bíblia",
    "tab_checklist": "Lista"
  },
  "uk": {
    "today": "Сьогодні",
    "bible_books": "Книги Біблії",
    "chapter_checklist": "Список розділів",
    "calendar": "Календар",
    "log": "Журнал",
    "notes": "Нотатки",
    "insights": "Аналітика",
    "about": "Про нас",
    "account": "Обліковий запис",
    "settings": "Налаштування",
    "admin": "Адміністратор",
    "users": "Користувачі",
    "feedback": "Зворотній зв'язок",
    "give_feedback": "Залишити відгук",
    "engagement": "Залученість",
    "log_out": "Вийти",
    "sign_up": "Зареєструватися",
    "sign_in": "Увійти",
    "more": "Ще",
    "tab_bible": "Біблія",
    "tab_checklist": "Список"
  }
}
</i18n>
