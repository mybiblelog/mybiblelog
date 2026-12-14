<template>
  <main>
    <div class="content-column">
      <div class="mbl-level">
        <div class="mbl-level-left">
          <h1 class="mbl-title">
            {{ t('title') }}
          </h1>
        </div>
        <div class="mbl-level-right">
          <input v-model="searchText" class="mbl-input" type="text" :placeholder="t('search_by_email')">
        </div>
      </div>

      <admin-user-platform-report @apply-filter="applyFilter" />

      <div class="users-page__filters">
        <div class="users-page__filter-group" role="group" :aria-label="t('filter_platforms')">
          <span class="mbl-text-small mbl-text-muted">{{ t('filter_platforms') }}</span>
          <button
            v-for="platform in PLATFORMS"
            :key="platform"
            class="mbl-button mbl-button--sm"
            :class="filter.platforms.includes(platform) ? 'mbl-button--primary' : 'mbl-button--light'"
            :aria-pressed="filter.platforms.includes(platform)"
            type="button"
            @click="togglePlatform(platform)"
          >
            {{ platform }}
          </button>
          <label class="mbl-checkbox mbl-text-small">
            <input v-model="filter.platformsExact" type="checkbox">
            {{ filter.platforms.length ? t('filter_exact') : t('filter_none_recorded') }}
          </label>
        </div>
        <div class="users-page__filter-group">
          <span class="mbl-text-small mbl-text-muted">{{ t('filter_signup') }}</span>
          <div class="mbl-select mbl-select--sm">
            <select v-model="filter.signupPlatform" :aria-label="t('filter_signup')">
              <option value="">
                {{ t('filter_any') }}
              </option>
              <option v-for="platform in PLATFORMS" :key="platform" :value="platform">
                {{ platform }}
              </option>
              <option value="unknown">
                {{ t('filter_unknown') }}
              </option>
            </select>
          </div>
        </div>
        <div class="users-page__filter-group">
          <span class="mbl-text-small mbl-text-muted">{{ t('filter_locale') }}</span>
          <div class="mbl-select mbl-select--sm">
            <select v-model="filter.locale" :aria-label="t('filter_locale')">
              <option value="">
                {{ t('filter_any') }}
              </option>
              <option v-for="l in locales" :key="l.code" :value="l.code">
                {{ l.name }} ({{ l.code }})
              </option>
            </select>
          </div>
        </div>
        <button v-if="hasFilter" class="mbl-button mbl-button--sm mbl-button--light" type="button" @click="clearFilter">
          {{ t('filter_clear') }}
        </button>
      </div>

      <div class="users-page__toolbar">
        <div class="users-page__sort">
          <span class="mbl-text-small mbl-text-muted">{{ t('sort') }}</span>
          <button
            class="mbl-button mbl-button--sm"
            :class="sortOn === 'email' ? 'mbl-button--primary' : 'mbl-button--light'"
            type="button"
            @click="toggleSort('email')"
          >
            {{ t('sort_user') }}
            <template v-if="sortOn === 'email'">
              <caret-down-icon v-if="sortDirection === 1" />
              <caret-down-icon v-if="sortDirection === -1" class="flipped" />
            </template>
          </button>
          <button
            class="mbl-button mbl-button--sm"
            :class="sortOn === 'createdAt' ? 'mbl-button--primary' : 'mbl-button--light'"
            type="button"
            @click="toggleSort('createdAt')"
          >
            {{ t('sort_join_date') }}
            <template v-if="sortOn === 'createdAt'">
              <caret-down-icon v-if="sortDirection === 1" />
              <caret-down-icon v-if="sortDirection === -1" class="flipped" />
            </template>
          </button>
        </div>
        <div class="users-page__limit">
          <span class="mbl-text-small mbl-text-muted">{{ t('per_page') }}</span>
          <div class="mbl-select mbl-select--sm">
            <select v-model="limit">
              <option v-for="size in [10, 25, 50, 100]" :key="size" :value="size">
                {{ size }}
              </option>
            </select>
          </div>
        </div>
      </div>

      <div v-if="users !== null">
        <div v-if="loadError">
          <p>{{ t('error_loading') }}</p>
        </div>
        <div v-else-if="!users.length">
          <p>{{ t('no_users') }}</p>
        </div>
        <template v-else>
          <div class="users-page__results-bar">
            <div class="mbl-text-small mbl-text-muted">
              {{ resultsSummary }}
            </div>
            <div v-if="totalPages > 1" class="users-page__pager">
              <div class="mbl-field mbl-field--addons mbl-field--flush" role="group" :aria-label="tc('pagination.label')">
                <p class="mbl-control">
                  <button
                    class="mbl-button mbl-button--sm mbl-button--light"
                    type="button"
                    :disabled="page <= 1"
                    :aria-label="tpager('pager.previous_page')"
                    @click="onPageChanged(page - 1)"
                  >
                    <caret-left-icon width="10px" height="18px" fill="currentColor" />
                  </button>
                </p>
                <div class="mbl-control">
                  <div class="mbl-select mbl-select--sm">
                    <select :value="page" :aria-label="tc('pagination.page')" @change="onPageChanged(Number(($event.target as HTMLSelectElement).value))">
                      <option v-for="p in totalPages" :key="p" :value="p">
                        {{ tpager('pager.page_number', { page: p }) }}
                      </option>
                    </select>
                  </div>
                </div>
                <p class="mbl-control">
                  <button
                    class="mbl-button mbl-button--sm mbl-button--light"
                    type="button"
                    :disabled="page >= totalPages"
                    :aria-label="tpager('pager.next_page')"
                    @click="onPageChanged(page + 1)"
                  >
                    <caret-right-icon width="10px" height="18px" fill="currentColor" />
                  </button>
                </p>
              </div>
            </div>
          </div>

          <div class="user-cards">
            <div v-for="(user, index) in users" :key="user._id" class="user-card mbl-card">
              <div class="user-card__email">
                <span class="user-card__number mbl-text-small mbl-text-muted">#{{ offset + index + 1 }}</span>
                {{ user.email }}
              </div>
              <div class="user-card__date mbl-text-small mbl-text-muted">
                {{ user.createdAt.split('T')[0] }}
              </div>
              <div class="user-card__platforms mbl-text-small mbl-text-muted">
                <span>{{ user.settings?.locale }}</span>
                <span
                  v-for="platform in userPlatforms(user)"
                  :key="platform"
                  class="user-card__platform"
                  :class="{ 'user-card__platform--signup': platform === user.signupPlatform }"
                  :title="platform === user.signupPlatform ? t('signed_up_here') : undefined"
                >{{ platform }}</span>
              </div>
              <div class="user-card__actions">
                <button class="mbl-button mbl-button--light mbl-button--primary mbl-button--sm" @click="openUserDetails(user)">
                  {{ t('details') }}
                </button>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>

    <admin-user-detail-modal
      :user="selectedUser"
      :open="!!selectedUser"
      @close="closeUserDetails"
      @user-deleted="onUserDeleted"
    />
  </main>
</template>

<script setup lang="ts">
import { locales } from '@mybiblelog/shared';
import AdminUserDetailModal from '~/components/admin/AdminUserDetailModal.vue';
import AdminUserPlatformReport, { type AdminPlatform, type AdminUserFilter } from '~/components/admin/AdminUserPlatformReport.vue';
import CaretDownIcon from '~/components/svg/CaretDownIcon.vue';
import CaretLeftIcon from '~/components/svg/CaretLeftIcon.vue';
import CaretRightIcon from '~/components/svg/CaretRightIcon.vue';

definePageMeta({ middleware: ['auth'], auth: 'admin' });
useHead({ meta: [{ name: 'robots', content: 'noindex' }] });

interface AdminUser {
  _id: string;
  email: string;
  createdAt: string;
  googleId?: string;
  hasLocalAccount?: boolean;
  settings?: { locale: string };
  platforms?: Partial<Record<AdminPlatform, { firstSeenAt: string }>>;
  signupPlatform?: AdminPlatform | null;
}

const PLATFORMS: AdminPlatform[] = ['web', 'android', 'ios'];

const { $http } = useNuxtApp();
const { t } = useTranslation('admin', { keyPrefix: 'adminUsersPage' });
const { t: tc } = useTranslation('common');
const { t: tpager } = useTranslation('admin');

const users = ref<AdminUser[] | null>(null);
const totalUsers = ref(0);
const loadError = ref(false);
const selectedUser = ref<AdminUser | null>(null);
const sortOn = ref<'email' | 'createdAt'>('createdAt');
const sortDirection = ref(-1);
const searchText = ref('');
const limit = ref(50);
const page = ref(1);
const emptyFilter = (): AdminUserFilter => ({ platforms: [], platformsExact: false, signupPlatform: '', locale: '' });
const filter = reactive<AdminUserFilter>(emptyFilter());
const hasFilter = computed(() => Boolean(filter.platforms.length || filter.platformsExact || filter.signupPlatform || filter.locale));

const offset = computed(() => (page.value - 1) * limit.value);
const totalPages = computed(() => Math.ceil(totalUsers.value / limit.value) || 1);
const resultsSummary = computed(() => {
  if (!totalUsers.value) { return t('summary_none'); }
  if (totalUsers.value <= limit.value) { return t('summary_all', { total: totalUsers.value }); }
  const first = offset.value + 1;
  const last = Math.min(offset.value + (users.value?.length ?? 0), totalUsers.value);
  return t('summary_range', { first, last, total: totalUsers.value });
});

function buildUrl() {
  const params = new URLSearchParams();
  if (searchText.value) { params.set('searchText', searchText.value); }
  if (sortOn.value) { params.set('sortOn', sortOn.value); }
  params.set('sortDirection', sortDirection.value === 1 ? 'ascending' : 'descending');
  params.set('limit', String(limit.value));
  if (offset.value) { params.set('offset', String(offset.value)); }
  if (filter.platforms.length) { params.set('platforms', filter.platforms.join(',')); }
  if (filter.platformsExact) { params.set('platformsExact', 'true'); }
  if (filter.signupPlatform) { params.set('signupPlatform', filter.signupPlatform); }
  if (filter.locale) { params.set('locale', filter.locale); }
  return `/api/admin/users?${params}`;
}

async function loadUsers() {
  loadError.value = false;
  try {
    const { data, meta } = await $http.get<AdminUser[]>(buildUrl());
    users.value = data;
    totalUsers.value = (meta as { pagination: { size: number } }).pagination.size;
  }
  catch {
    users.value = [];
    loadError.value = true;
  }
}

function toggleSort(column: 'email' | 'createdAt') {
  if (sortOn.value !== column) {
    sortOn.value = column;
    sortDirection.value = 1;
  }
  else {
    sortDirection.value *= -1;
  }
  loadUsers();
}

function onPageChanged(newPage: number) {
  const clamped = Math.min(Math.max(newPage, 1), totalPages.value);
  if (clamped === page.value) { return; }
  page.value = clamped;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function togglePlatform(platform: AdminPlatform) {
  filter.platforms = filter.platforms.includes(platform)
    ? filter.platforms.filter((p) => p !== platform)
    : PLATFORMS.filter((p) => p === platform || filter.platforms.includes(p));
}

function applyFilter(next: Partial<AdminUserFilter>) {
  Object.assign(filter, emptyFilter(), next);
}

function clearFilter() {
  Object.assign(filter, emptyFilter());
}

/** Platforms in first-seen order, so the signup platform (if known) leads. */
function userPlatforms(user: AdminUser): AdminPlatform[] {
  const entries = Object.entries(user.platforms ?? {}) as [AdminPlatform, { firstSeenAt: string }][];
  return entries.sort((a, b) => a[1].firstSeenAt.localeCompare(b[1].firstSeenAt)).map(([p]) => p);
}

function openUserDetails(user: AdminUser) {
  selectedUser.value = user;
}

function closeUserDetails() {
  selectedUser.value = null;
}

function onUserDeleted() {
  selectedUser.value = null;
  loadUsers();
}

watch(limit, () => { page.value = 1; loadUsers(); });
watch(filter, () => {
  if (page.value !== 1) { page.value = 1; } // the page watcher reloads
  else { loadUsers(); }
});
watch(page, () => { loadUsers(); });
watch(searchText, () => {
  if (searchText.value.length > 0 && searchText.value.length < 3) { return; }
  page.value = 1;
  loadUsers();
});

onMounted(() => { loadUsers(); });
</script>

<style scoped>
.users-page__filters {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-sm) var(--mbl-space-md);
  flex-wrap: wrap;
  margin-bottom: var(--mbl-space-md);
}

.users-page__filter-group {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-xs);
  flex-wrap: wrap;
}

.users-page__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mbl-space-md);
  margin-bottom: var(--mbl-space-md);
  flex-wrap: wrap;
}

.users-page__sort {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-xs);
}

.users-page__limit {
  display: flex;
  align-items: center;
  gap: var(--mbl-space-xs);
}

.users-page__results-bar {
  position: sticky;
  top: calc(var(--header-height) + 0.5rem - 1px);
  z-index: 10;
  background: var(--mbl-app-canvas-bg);
  padding: var(--mbl-space-xs) var(--mbl-space-md);
  margin-left: calc(-1 * var(--mbl-space-xs));
  margin-right: calc(-1 * var(--mbl-space-xs));
  margin-bottom: var(--mbl-space-md);
  border-bottom: 1px solid var(--mbl-border-soft);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mbl-space-md);
}

.users-page__pager {
  flex-shrink: 0;
}

.user-cards {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-md);
}

.user-card {
  display: grid;
  grid-template-columns: 1fr auto;
  grid-template-rows: auto auto;
  gap: var(--mbl-space-xs) var(--mbl-space-md);
  padding: var(--mbl-space-sm) var(--mbl-space-md);
}

.user-card__email {
  align-self: center;
  display: flex;
  align-items: baseline;
  gap: var(--mbl-space-xs);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-card__number {
  flex-shrink: 0;
}

.user-card__date {
  align-self: center;
  text-align: right;
  white-space: nowrap;
}

.user-card__platforms {
  align-self: center;
  display: flex;
  flex-wrap: wrap;
  gap: var(--mbl-space-xs);
}

.user-card__platform {
  padding: 0 var(--mbl-space-xs);
  border: 1px solid var(--mbl-border-soft);
  border-radius: var(--mbl-radius-sm);
}

.user-card__platform--signup {
  font-weight: 600;
}

.user-card__actions {
  display: flex;
  justify-content: flex-end;
}

.flipped {
  transform: rotate(180deg);
}
</style>
