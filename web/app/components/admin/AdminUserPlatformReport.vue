<template>
  <details class="platform-report mbl-box" @toggle="onToggle">
    <summary class="platform-report__summary">
      {{ t('title') }}
    </summary>

    <p v-if="loadError" class="mbl-text-muted">
      {{ t('error_loading') }}
    </p>
    <p v-else-if="!report" class="mbl-text-muted">
      {{ t('loading') }}
    </p>
    <template v-else>
      <div class="platform-report__meta mbl-text-small mbl-text-muted">
        <span>{{ t('generated', { total: report.totalUsers, when: generatedAgo }) }}</span>
        <button class="mbl-button mbl-button--sm mbl-button--light" type="button" :disabled="loading" @click="load(true)">
          {{ t('refresh') }}
        </button>
      </div>
      <p class="mbl-text-small mbl-text-muted">
        {{ t('hint') }}
      </p>

      <div class="platform-report__grid">
        <div class="mbl-table-wrap">
          <table class="mbl-table mbl-table--narrow mbl-table--full">
            <thead>
              <tr>
                <th>{{ t('column_platform') }}</th>
                <th class="platform-report__num">
                  {{ t('column_users') }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="platform in PLATFORMS" :key="platform" class="platform-report__row" @click="apply({ platforms: [platform] })">
                <td>{{ platform }}</td>
                <td class="platform-report__num">
                  {{ report.byPlatform[platform] }}
                </td>
              </tr>
              <tr class="platform-report__row" @click="apply({ platforms: [], platformsExact: true })">
                <td class="mbl-text-muted">
                  {{ t('none_recorded') }}
                </td>
                <td class="platform-report__num">
                  {{ report.noPlatform }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="mbl-table-wrap">
          <table class="mbl-table mbl-table--narrow mbl-table--full">
            <thead>
              <tr>
                <th>{{ t('column_locale') }}</th>
                <th class="platform-report__num">
                  {{ t('column_users') }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in report.byLocale" :key="row.locale" class="platform-report__row" @click="apply({ locale: row.locale })">
                <td>{{ localeName(row.locale) }}</td>
                <td class="platform-report__num">
                  {{ row.count }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="mbl-table-wrap">
        <table class="mbl-table mbl-table--narrow mbl-table--full">
          <thead>
            <tr>
              <th>{{ t('column_combination') }}</th>
              <th class="platform-report__num">
                {{ t('column_users') }}
              </th>
              <th>{{ t('column_signup') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in report.byCombination"
              :key="row.platforms.join('+')"
              class="platform-report__row"
              @click="apply({ platforms: row.platforms, platformsExact: true })"
            >
              <td>{{ row.platforms.length ? row.platforms.join(' + ') : t('none_recorded') }}</td>
              <td class="platform-report__num">
                {{ row.count }}
              </td>
              <td class="platform-report__signup">
                <button
                  v-for="[signup, count] in signupEntries(row.bySignupPlatform)"
                  :key="signup"
                  class="mbl-button mbl-button--sm mbl-button--light"
                  type="button"
                  @click.stop="apply({ platforms: row.platforms, platformsExact: true, signupPlatform: signup })"
                >
                  {{ signup === 'unknown' ? t('signup_unknown') : signup }}: {{ count }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </details>
</template>

<script setup lang="ts">
import { displayTimeSince, locales } from '@mybiblelog/shared';

export type AdminPlatform = 'web' | 'android' | 'ios';
export type SignupPlatform = AdminPlatform | 'unknown';

export interface AdminUserFilter {
  platforms: AdminPlatform[];
  platformsExact: boolean;
  signupPlatform: SignupPlatform | '';
  locale: string;
}

interface PlatformReport {
  generatedAt: string;
  totalUsers: number;
  byLocale: { locale: string; count: number }[];
  byPlatform: Record<AdminPlatform, number>;
  noPlatform: number;
  byCombination: { platforms: AdminPlatform[]; count: number; bySignupPlatform: Partial<Record<SignupPlatform, number>> }[];
}

const PLATFORMS: AdminPlatform[] = ['web', 'android', 'ios'];

const emit = defineEmits<{ (e: 'apply-filter', filter: Partial<AdminUserFilter>): void }>();

const { $http } = useNuxtApp();
const { t, locale } = useTranslation('admin', { keyPrefix: 'adminUserPlatformReport' });

const report = ref<PlatformReport | null>(null);
const loading = ref(false);
const loadError = ref(false);

const generatedAgo = computed(() => (report.value ? displayTimeSince(report.value.generatedAt, locale.value) : ''));

function localeName(code: string) {
  const match = locales.find((l) => l.code === code);
  return match ? `${match.name} (${code})` : code;
}

function signupEntries(bySignup: Partial<Record<SignupPlatform, number>>) {
  return Object.entries(bySignup).sort((a, b) => b[1] - a[1]) as [SignupPlatform, number][];
}

// The report is fetched only once the panel is opened, so ordinary visits to
// the users page never trigger the (server-cached) whole-collection count.
async function load(refresh = false) {
  loading.value = true;
  loadError.value = false;
  try {
    const { data } = await $http.get<PlatformReport>(`/api/admin/reports/user-platforms${refresh ? '?refresh=true' : ''}`);
    report.value = data;
  }
  catch {
    loadError.value = true;
  }
  finally {
    loading.value = false;
  }
}

function onToggle(event: Event) {
  if ((event.target as HTMLDetailsElement).open && !report.value && !loading.value) {
    load();
  }
}

function apply(filter: Partial<AdminUserFilter>) {
  emit('apply-filter', { platforms: [], platformsExact: false, signupPlatform: '', locale: '', ...filter });
}
</script>

<style scoped>
.platform-report {
  margin-bottom: var(--mbl-space-md);
}

.platform-report__summary {
  cursor: pointer;
  font-weight: 600;
}

.platform-report__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mbl-space-sm);
  margin-top: var(--mbl-space-sm);
}

.platform-report__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: var(--mbl-space-md);
  margin-bottom: var(--mbl-space-md);
}

.platform-report__row {
  cursor: pointer;
}

.platform-report__num {
  text-align: right;
  white-space: nowrap;
}

.platform-report__signup {
  display: flex;
  flex-wrap: wrap;
  gap: var(--mbl-space-xs);
}
</style>
