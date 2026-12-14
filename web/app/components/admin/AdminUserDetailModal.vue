<template>
  <app-modal :open="open" :title="t('title')" @close="emit('close')">
    <template #content>
      <div>
        <p class="mbl-text-small mbl-text-muted">
          {{ tc('form.email') }}
        </p>
        <p>{{ user?.email || '—' }}</p>
      </div>
      <br>
      <div>
        <p class="mbl-text-small mbl-text-muted">
          {{ t('login_methods') }}
        </p>
        <div class="admin-user-detail__login-methods">
          <span v-if="user?.googleId" class="admin-user-detail__login-badge">{{ t('login_google') }}</span>
          <span v-if="user?.hasLocalAccount" class="admin-user-detail__login-badge">{{ t('login_password') }}</span>
          <span v-if="!user?.googleId && !user?.hasLocalAccount" class="mbl-text-muted">—</span>
        </div>
      </div>
      <br>
      <div v-if="statsLoading" class="admin-user-detail__loading mbl-text-muted mbl-text-small">
        {{ tc('status.loading') }}
      </div>
      <div v-else-if="statsError" class="admin-user-detail__error mbl-text-small">
        {{ t('stats_error') }}
      </div>
      <dl v-else-if="stats" class="admin-user-detail__stats">
        <div class="admin-user-detail__stat">
          <dt class="mbl-text-small mbl-text-muted">
            {{ t('join_date') }}
          </dt>
          <dd>{{ stats.joinDate ? stats.joinDate.split('T')[0] : '—' }}<span v-if="stats.joinDate" class="admin-user-detail__days-ago"> ({{ daysAgo(stats.joinDate) }})</span></dd>
        </div>
        <div class="admin-user-detail__stat">
          <dt class="mbl-text-small mbl-text-muted">
            {{ t('feedbacks') }}
          </dt>
          <dd>{{ stats.feedbackCount }}</dd>
        </div>
        <div class="admin-user-detail__stat">
          <dt class="mbl-text-small mbl-text-muted">
            {{ t('last_log_entry') }}
          </dt>
          <dd>{{ stats.lastLogEntryDate || '—' }}<span v-if="stats.lastLogEntryDate" class="admin-user-detail__days-ago"> ({{ daysAgo(stats.lastLogEntryDate) }})</span></dd>
        </div>
        <div class="admin-user-detail__stat">
          <dt class="mbl-text-small mbl-text-muted">
            {{ t('log_entries') }}
          </dt>
          <dd>{{ stats.logEntryCount }}</dd>
        </div>
        <div class="admin-user-detail__stat">
          <dt class="mbl-text-small mbl-text-muted">
            {{ t('last_note') }}
          </dt>
          <dd>{{ stats.lastNoteDate ? stats.lastNoteDate.split('T')[0] : '—' }}<span v-if="stats.lastNoteDate" class="admin-user-detail__days-ago"> ({{ daysAgo(stats.lastNoteDate) }})</span></dd>
        </div>
        <div class="admin-user-detail__stat">
          <dt class="mbl-text-small mbl-text-muted">
            {{ t('notes') }}
          </dt>
          <dd>{{ stats.noteCount }}</dd>
        </div>
      </dl>
      <div v-if="stats" class="admin-user-detail__platforms">
        <p class="mbl-text-small mbl-text-muted">
          {{ t('platforms') }}
        </p>
        <p v-if="!platformEntries.length" class="mbl-text-muted">
          —
        </p>
        <ul v-else class="admin-user-detail__platform-list">
          <li v-for="entry in platformEntries" :key="entry.platform">
            <strong>{{ entry.platform }}</strong>
            · {{ entry.appVersion || t('version_unknown') }}
            <span class="admin-user-detail__days-ago">
              {{ t('last_active', { when: daysAgo(entry.lastSeenAt) }) }}
            </span>
          </li>
        </ul>
      </div>

      <div v-if="user" class="admin-user-detail__actions mbl-button-group">
        <button class="mbl-button mbl-button--primary" type="button" :disabled="statsError" @click="signInAsUser">
          {{ t('sign_in_as_user') }}
        </button>
        <button v-if="allowDelete" class="mbl-button mbl-button--danger" type="button" @click="deleteUser">
          {{ t('delete_user') }}
        </button>
      </div>
    </template>
    <template #footer>
      <button class="mbl-button" type="button" @click="emit('close')">
        {{ tc('actions.close') }}
      </button>
    </template>
  </app-modal>
</template>

<script setup lang="ts">
import { displayTimeSince } from '@mybiblelog/shared';
import AppModal from '~/components/popups/AppModal.vue';
import { sessionStore } from '~/helpers/app-storage';
import { useDialogStore } from '~/stores/dialog';
import { useAuthStore } from '~/stores/auth';
import { useAppInitStore } from '~/stores/app-init';

interface AdminUser {
  email: string;
  googleId?: string;
  hasLocalAccount?: boolean;
}

interface UserStats {
  joinDate?: string;
  feedbackCount: number;
  lastLogEntryDate?: string;
  logEntryCount: number;
  lastNoteDate?: string;
  noteCount: number;
  platforms?: Record<string, { firstSeenAt: string; lastSeenAt: string; appVersion: string | null }>;
}

const props = withDefaults(defineProps<{
  user?: AdminUser | null;
  open?: boolean;
  allowDelete?: boolean;
}>(), {
  user: null,
  open: false,
  allowDelete: true,
});

const emit = defineEmits<{
  close: [];
  'user-deleted': [];
}>();

const { $http } = useNuxtApp();
const { t, locale } = useTranslation('admin', { keyPrefix: 'adminUserDetailModal' });
const { t: tc } = useTranslation('common');
const dialogStore = useDialogStore();
const authStore = useAuthStore();
const router = useRouter();
const localePath = useLocalePath();

const stats = ref<UserStats | null>(null);
const statsLoading = ref(false);
const statsError = ref(false);

// Bumped on every load/close so a stale response from a rapid reopen (or user switch)
// can't overwrite state from a request that's since been superseded.
let statsRequestId = 0;

const platformEntries = computed(() => Object.entries(stats.value?.platforms ?? {})
  .map(([platform, activity]) => ({ platform, ...activity }))
  .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt)));

function daysAgo(dateStr: string) {
  return displayTimeSince(dateStr, locale.value);
}

async function loadStats() {
  const requestId = ++statsRequestId;
  stats.value = null;
  statsError.value = false;
  statsLoading.value = true;
  try {
    const { data } = await $http.get<UserStats>(`/api/admin/users/${props.user!.email}/stats`);
    if (requestId !== statsRequestId) { return; }
    stats.value = data;
  }
  catch {
    if (requestId !== statsRequestId) { return; }
    statsError.value = true;
  }
  finally {
    if (requestId === statsRequestId) {
      statsLoading.value = false;
    }
  }
}

async function signInAsUser() {
  const confirmed = await dialogStore.confirm({ message: t('confirm_sign_in') });
  if (!confirmed) { return; }
  try {
    sessionStore.clearAll();
    await $http.get(`/api/admin/users/${props.user!.email}/login`);
    await authStore.refreshUser();
    // Drop the previous user's cached data so the next page reloads this user's.
    useAppInitStore().resetUserData();
    emit('close');
    router.push(localePath('start'));
  }
  catch {
    await dialogStore.alert({ message: t('error_sign_in') });
  }
}

async function deleteUser() {
  if (props.user!.email === authStore.user?.email) {
    await dialogStore.alert({ message: t('error_delete_self') });
    return;
  }
  let confirmed = await dialogStore.confirm({
    message: t('confirm_delete', { email: props.user!.email }),
    confirmButtonType: 'danger',
  });
  if (!confirmed) { return; }
  confirmed = await dialogStore.confirm({
    message: t('confirm_delete_final', { email: props.user!.email }),
    confirmButtonType: 'danger',
  });
  if (!confirmed) { return; }
  try {
    await $http.delete(`/api/admin/users/${props.user!.email}`);
    emit('user-deleted');
  }
  catch {
    await dialogStore.alert({ message: t('error_delete') });
  }
}

watch(() => props.open, (isOpen) => {
  if (isOpen && props.user) {
    loadStats();
  }
  else {
    statsRequestId += 1;
    stats.value = null;
    statsLoading.value = false;
    statsError.value = false;
  }
});
</script>

<style scoped>
.admin-user-detail__loading,
.admin-user-detail__error {
  margin-bottom: var(--mbl-space-md);
}

.admin-user-detail__stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--mbl-space-sm) var(--mbl-space-xl);
  margin: 0 0 var(--mbl-space-lg);
}

.admin-user-detail__stat dt {
  margin-bottom: var(--mbl-space-3xs);
}

.admin-user-detail__stat dd {
  margin: 0;
  font-weight: 500;
}

.admin-user-detail__days-ago {
  font-weight: 400;
  opacity: 0.6;
  font-size: 0.875em;
}

.admin-user-detail__platforms {
  margin-bottom: var(--mbl-space-lg);
}

.admin-user-detail__platform-list {
  margin: var(--mbl-space-2xs) 0 0;
  padding: 0;
  list-style: none;
}

.admin-user-detail__login-methods {
  display: flex;
  gap: var(--mbl-space-xs);
  flex-wrap: wrap;
  margin-top: var(--mbl-space-2xs);
}

.admin-user-detail__login-badge {
  display: inline-block;
  padding: var(--mbl-space-3xs) var(--mbl-space-xs);
  border-radius: var(--mbl-radius-pill);
  font-size: 0.8125rem;
  font-weight: 500;
  background: var(--mbl-surface-2, #e9ecef);
  color: var(--mbl-text, inherit);
}
</style>
