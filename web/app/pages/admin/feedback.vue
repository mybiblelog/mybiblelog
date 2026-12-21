<template>
  <main>
    <div class="content-column">
      <h1 class="mbl-title">
        {{ t('title') }}
      </h1>

      <div class="mbl-tabs">
        <ul>
          <li>
            <a
              href="#"
              :class="{ 'router-link-exact-active': view === 'open' }"
              @click.prevent="setView('open')"
            >
              {{ t('tab_open') }}
            </a>
          </li>
          <li>
            <a
              href="#"
              :class="{ 'router-link-exact-active': view === 'resolved' }"
              @click.prevent="setView('resolved')"
            >
              {{ t('tab_resolved') }}
            </a>
          </li>
          <li>
            <a
              href="#"
              :class="{ 'router-link-exact-active': view === 'archived' }"
              @click.prevent="setView('archived')"
            >
              {{ t('tab_archived') }}
            </a>
          </li>
        </ul>
      </div>

      <div v-if="!feedbacks.length && !loading">
        <p>{{ emptyMessage }}</p>
      </div>

      <template v-else>
        <div class="feedback-page__results-bar">
          <div class="mbl-text-small mbl-text-muted">
            {{ resultsSummary }}
          </div>
          <div v-if="totalPages > 1" class="feedback-page__pager">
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

        <div class="feedback-cards">
          <div v-for="feedback in feedbacks" :key="feedback._id" class="feedback-card mbl-card">
            <div class="feedback-card__date mbl-text-small mbl-text-muted">
              {{ formatDateTime(feedback.createdAt) }}
            </div>
            <div class="feedback-card__kind mbl-text-small" :class="feedbackKindClass(feedback.kind)">
              {{ feedbackKindLabel(feedback.kind) }}
            </div>
            <div class="feedback-card__message">
              {{ feedback.message }}
            </div>
            <div class="feedback-card__email mbl-text-small">
              <button v-if="feedback.owner" class="feedback-card__email-button" type="button" @click="openUserFromFeedback(feedback)">
                {{ feedback.email }}
              </button>
              <span v-else class="feedback-card__email-text">{{ feedback.email }}</span>
              <span class="feedback-badge" :class="feedback.owner ? 'feedback-badge--user' : 'feedback-badge--guest'">
                {{ feedback.owner ? t('badge_user') : t('badge_guest') }}
              </span>
            </div>
            <div class="feedback-card__ip mbl-text-small mbl-text-muted">
              {{ feedback.ip }}
            </div>
            <div class="feedback-card__actions">
              <template v-if="feedback.status === 'open'">
                <button
                  class="mbl-button mbl-button--sm mbl-button--light"
                  type="button"
                  @click="setStatus(feedback, 'resolved')"
                >
                  {{ t('resolve') }}
                </button>
              </template>
              <template v-else-if="feedback.status === 'resolved'">
                <button
                  class="mbl-button mbl-button--sm mbl-button--light"
                  type="button"
                  @click="setStatus(feedback, 'open')"
                >
                  {{ t('reopen') }}
                </button>
                <button
                  class="mbl-button mbl-button--sm mbl-button--light"
                  type="button"
                  @click="setStatus(feedback, 'archived')"
                >
                  {{ t('archive') }}
                </button>
              </template>
              <template v-else>
                <button
                  class="mbl-button mbl-button--sm mbl-button--light"
                  type="button"
                  @click="setStatus(feedback, 'open')"
                >
                  {{ t('reopen') }}
                </button>
                <button
                  class="mbl-button mbl-button--sm mbl-button--light"
                  type="button"
                  @click="setStatus(feedback, 'resolved')"
                >
                  {{ t('unarchive') }}
                </button>
                <button
                  class="mbl-button mbl-button--sm mbl-button--danger"
                  type="button"
                  @click="deleteFeedback(feedback)"
                >
                  {{ tc('actions.delete') }}
                </button>
              </template>
            </div>
          </div>
        </div>
      </template>
    </div>

    <admin-user-detail-modal
      :user="selectedUser"
      :open="!!selectedUser"
      :allow-delete="false"
      @close="closeUserDetails"
    />
  </main>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import AdminUserDetailModal from '~/components/admin/AdminUserDetailModal.vue';
import CaretLeftIcon from '~/components/svg/CaretLeftIcon.vue';
import CaretRightIcon from '~/components/svg/CaretRightIcon.vue';
import { useDialogStore } from '~/stores/dialog';

definePageMeta({ middleware: ['auth'], auth: 'admin' });
useHead({ meta: [{ name: 'robots', content: 'noindex' }] });

const PAGE_LIMIT = 10;

type FeedbackStatus = 'open' | 'resolved' | 'archived';

interface Feedback {
  _id: string;
  createdAt: string;
  kind: string;
  message: string;
  email: string;
  owner?: string;
  ip?: string;
  status: FeedbackStatus;
}

const { $http } = useNuxtApp();
const { t } = useTranslation('admin', { keyPrefix: 'adminFeedbackPage' });
const { t: tc } = useTranslation('common');
const { t: tpager } = useTranslation('admin');
const dialogStore = useDialogStore();

const view = ref<FeedbackStatus>('open');
const feedbacks = ref<Feedback[]>([]);
const loading = ref(false);
const selectedUser = ref<{ email: string } | null>(null);

const { page, totalPages, offset, summary, applyServerMeta, goToPage: onPageChanged, reset: resetToFirstPage } = usePagedResource({
  limit: PAGE_LIMIT,
  load: loadFeedbacks,
  scrollToTopOnPageChange: true,
});

const resultsSummary = computed(() => {
  const s = summary.value;
  if (s.kind === 'none') { return t('summary_none'); }
  if (s.kind === 'all') { return t('summary_all', { total: s.total }); }
  return t('summary_range', { first: s.first, last: s.last, total: s.total });
});
const emptyMessage = computed(() => {
  if (view.value === 'resolved') { return t('empty_resolved'); }
  if (view.value === 'archived') { return t('empty_archived'); }
  return t('empty_open');
});

function formatDateTime(dateStr: string) {
  return dayjs(dateStr).format('YYYY-MM-DD hh:mm a');
}

// Kinds come back raw from the API; anything unrecognized (e.g. a kind retired
// from the submission form) falls back to the stored value.
const FEEDBACK_KIND_KEYS: Record<string, string> = {
  bug: 'kind_bug',
  feature: 'kind_feature',
  comment: 'kind_comment',
  question: 'kind_question',
};

function feedbackKindLabel(kind: string) {
  const key = FEEDBACK_KIND_KEYS[kind];
  return key ? t(key) : kind;
}

function feedbackKindClass(kind: string) {
  return {
    'mbl-text-success': kind === 'feature',
    'mbl-text-warning': kind === 'question' || kind === 'comment',
    'mbl-text-danger': kind === 'bug',
  };
}

async function loadFeedbacks() {
  loading.value = true;
  try {
    const url = `/api/admin/feedback?offset=${offset.value}&limit=${PAGE_LIMIT}&status=${view.value}`;
    const { data, meta } = await $http.get<Feedback[]>(url);
    feedbacks.value = data;
    const p = (meta as { pagination?: { offset?: number; size?: number } } | undefined)?.pagination || {};
    applyServerMeta(p, feedbacks.value.length);
  }
  catch {
    feedbacks.value = [];
  }
  finally {
    loading.value = false;
  }
}

function openUserFromFeedback(feedback: Feedback) {
  selectedUser.value = { email: feedback.email };
}

function closeUserDetails() {
  selectedUser.value = null;
}

function setView(newView: FeedbackStatus) {
  if (view.value === newView) { return; }
  view.value = newView;
  resetToFirstPage();
  loadFeedbacks();
}

async function setStatus(feedback: Feedback, status: FeedbackStatus) {
  try {
    await $http.patch(`/api/admin/feedback/${feedback._id}`, { status });
    await loadFeedbacks();
  }
  catch {
    await dialogStore.alert({ message: t('error_update') });
  }
}

async function deleteFeedback(feedback: Feedback) {
  const confirmed = await dialogStore.confirm({
    message: t('confirm_delete'),
    confirmButtonType: 'danger',
  });
  if (!confirmed) { return; }
  try {
    await $http.delete(`/api/admin/feedback/${feedback._id}`);
    await loadFeedbacks();
  }
  catch {
    await dialogStore.alert({ message: t('error_delete') });
  }
}

onMounted(() => { loadFeedbacks(); });
</script>

<style scoped>
.feedback-page__results-bar {
  position: sticky;
  top: calc(var(--header-height) + 0.5rem - 1px);
  z-index: 10;
  background: var(--mbl-app-canvas-bg);
  padding: var(--mbl-space-xs) var(--mbl-space-md);
  margin-left: calc(-1 * var(--mbl-space-xs));
  margin-right: calc(-1 * var(--mbl-space-xs));
  border-bottom: 1px solid var(--mbl-border-soft);
  margin-bottom: var(--mbl-space-md);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mbl-space-md);
}

.feedback-cards {
  display: flex;
  flex-direction: column;
  gap: var(--mbl-space-md);
}

.feedback-card {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--mbl-space-xs) var(--mbl-space-md);
  padding: var(--mbl-space-sm) var(--mbl-space-md);
}

.feedback-card__date {
  align-self: center;
}

.feedback-card__kind {
  text-align: right;
  align-self: center;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.feedback-card__message {
  grid-column: 1 / -1;
  padding: var(--mbl-space-xs) 0;
  word-break: break-word;
}

.feedback-card__email {
  align-self: center;
  display: flex;
  align-items: center;
  gap: var(--mbl-space-xs);
  min-width: 0;
}

.feedback-card__email-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.feedback-card__email-button {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
  background: none;
  border: none;
  padding: 0;
  font: inherit;
  color: var(--mbl-link);
  cursor: pointer;
  text-align: left;
  text-decoration: underline;
}

.feedback-card__ip {
  text-align: right;
  align-self: center;
}

.feedback-card__actions {
  grid-column: 1 / -1;
  display: flex;
  justify-content: flex-end;
  gap: var(--mbl-space-xs);
  margin-top: var(--mbl-space-2xs);
}

.feedback-badge {
  display: inline-block;
  font-size: 0.7rem;
  font-weight: 600;
  line-height: 1;
  padding: 0.2em 0.45em;
  border-radius: var(--mbl-radius-sm);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  flex-shrink: 0;
}

.feedback-badge--user {
  background-color: var(--mbl-success);
  color: var(--neutral-0);
}

.feedback-badge--guest {
  background-color: var(--mbl-text-muted);
  color: var(--neutral-0);
}
</style>
