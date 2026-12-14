<template>
  <main>
    <section class="mbl-section">
      <div class="mbl-container">
        <h1 class="mbl-title">
          {{ t('title') }}
        </h1>
        <div class="mbl-content">
          <template v-if="loading">
            <p>{{ tc('status.loading') }}</p>
          </template>
          <template v-else>
            <engagement-chart :rows="engagementData" />
            <div class="mbl-box engagement-table-box">
              <div class="mbl-table-wrap">
                <table class="mbl-table mbl-table--narrow mbl-table--striped engagement-table">
                  <thead>
                    <tr>
                      <th>{{ tc('form.date') }}</th>
                      <th class="engagement-table__num">
                        {{ t('column_new') }}
                      </th>
                      <th class="engagement-table__num">
                        {{ t('column_web') }}
                      </th>
                      <th class="engagement-table__num">
                        {{ t('column_android') }}
                      </th>
                      <th class="engagement-table__num">
                        {{ t('column_ios') }}
                      </th>
                      <th class="engagement-table__num">
                        {{ t('column_logged') }}
                      </th>
                      <th class="engagement-table__num">
                        {{ t('column_notes') }}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="(row, index) in engagementData" :key="index">
                      <td>
                        <span class="engagement-table__weekday">{{ formatWeekday(row.date) }}</span>
                        {{ formatShortDate(row.date) }}
                      </td>
                      <td class="engagement-table__num">
                        {{ row.newUserAccounts }}
                      </td>
                      <td class="engagement-table__num">
                        {{ row.newUserAccountsByPlatform.web }}
                      </td>
                      <td class="engagement-table__num">
                        {{ row.newUserAccountsByPlatform.android }}
                      </td>
                      <td class="engagement-table__num">
                        {{ row.newUserAccountsByPlatform.ios }}
                      </td>
                      <td class="engagement-table__num">
                        {{ row.usersWithLogEntry }}
                      </td>
                      <td class="engagement-table__num">
                        {{ row.usersWithNote }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </template>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import EngagementChart from '~/components/admin/EngagementChart.vue';
import { useDialogStore } from '~/stores/dialog';

definePageMeta({ middleware: ['auth'], auth: 'admin' });
useHead({ meta: [{ name: 'robots', content: 'noindex' }] });

interface EngagementRow {
  date: string;
  newUserAccounts: number;
  newUserAccountsByPlatform: { web: number; android: number; ios: number };
  usersWithLogEntry: number;
  usersWithNote: number;
}

const { $http } = useNuxtApp();
const { t, locale } = useTranslation('admin', { keyPrefix: 'adminEngagementPage' });
const { t: tc } = useTranslation('common');
const dialogStore = useDialogStore();

const loading = ref(true);
const engagementData = ref<EngagementRow[]>([]);

function formatWeekday(date: string) {
  return dayjs(date).locale(locale.value).format('ddd');
}

function formatShortDate(date: string) {
  return dayjs(date).locale(locale.value).format('MMM D');
}

onMounted(async () => {
  try {
    const { data } = await $http.get<EngagementRow[]>('/api/admin/reports/user-engagement/past-week');
    engagementData.value = data;
  }
  catch {
    await dialogStore.alert({ message: t('error_loading') });
  }
  loading.value = false;
});
</script>

<style scoped>
/*
 * mbl-table-wrap lets the table scroll horizontally instead of squeezing
 * columns unreadably narrow on small screens; --narrow keeps per-row padding
 * tight so as many dates as possible are visible without scrolling. The date
 * column stays pinned during that scroll so a row's date is never lost.
 */
.engagement-table {
  font-size: 0.9em;
}

.engagement-table td {
  white-space: nowrap;
}

.engagement-table th:first-child,
.engagement-table td:first-child {
  background: var(--mbl-bg);
  left: 0;
  position: sticky;
}

.engagement-table tbody tr:nth-child(even) td:first-child {
  background: var(--mbl-bg-subtle);
}

.engagement-table-box {
  margin-bottom: var(--mbl-fab-clearance);
}

.engagement-table__weekday {
  color: var(--mbl-text-muted);
  display: block;
  font-size: 0.7em;
  font-weight: 600;
  text-transform: uppercase;
}

.engagement-table__num {
  font-variant-numeric: tabular-nums;
  text-align: right;
}
</style>
