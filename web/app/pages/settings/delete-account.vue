<template>
  <div>
    <h1 class="mbl-title mbl-title--4">
      {{ ts('sections.delete_account') }}
    </h1>
    <div class="mbl-content">
      <p>{{ t('description') }}</p>
      <ul>
        <li>{{ t('list.account') }}</li>
        <li>{{ t('list.log_entries') }}</li>
        <li>{{ t('list.notes') }}</li>
        <li>{{ t('list.export') }}</li>
        <li>{{ t('list.permanent') }}</li>
      </ul>
    </div>
    <div class="mbl-card">
      <div class="mbl-card__content">
        <form>
          <div class="mbl-field">
            <label class="mbl-checkbox">
              <input v-model="understand.logEntries" type="checkbox" data-testid="delete-account-understand-log-entries" :disabled="!mounted"> {{ t('understand.log_entries') }}
            </label>
          </div>
          <div class="mbl-field">
            <label class="mbl-checkbox">
              <input v-model="understand.export" type="checkbox" data-testid="delete-account-understand-export" :disabled="!mounted"> {{ t('understand.export') }}
            </label>
          </div>
          <div class="mbl-field">
            <label class="mbl-checkbox">
              <input v-model="understand.notes" type="checkbox" data-testid="delete-account-understand-notes" :disabled="!mounted"> {{ t('understand.notes') }}
            </label>
          </div>
          <div class="mbl-field">
            <label class="mbl-checkbox">
              <input v-model="understand.permanent" type="checkbox" data-testid="delete-account-understand-permanent" :disabled="!mounted"> {{ t('understand.permanent') }}
            </label>
          </div>
        </form>
        <button
          class="mbl-button mbl-button--primary"
          data-testid="delete-account-submit"
          :disabled="!mounted || !fullyUnderstands || formBusy"
          @click="deleteAccount"
        >
          {{ t('delete_my_account') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { deleteUserAccount } from '@mybiblelog/shared';
import { useToastStore } from '~/stores/toast';
import { useAuthStore } from '~/stores/auth';

definePageMeta({ middleware: ['auth'] });

const { t } = useTranslation('settings', { keyPrefix: 'settingsDeleteAccountPage' });
const { t: ts } = useTranslation('settings');
useHead({ title: () => ts('sections.delete_account'), meta: [{ name: 'robots', content: 'noindex' }] });

const mounted = ref(false);
onMounted(() => { mounted.value = true; });

const authStore = useAuthStore();
const toastStore = useToastStore();
const { $http } = useNuxtApp();

const formBusy = ref(false);
const understand = reactive({
  logEntries: false,
  export: false,
  notes: false,
  permanent: false,
});

const fullyUnderstands = computed(() =>
  understand.logEntries &&
  understand.export &&
  understand.notes &&
  understand.permanent,
);

async function deleteAccount() {
  if (formBusy.value) { return; }
  formBusy.value = true;
  try {
    await deleteUserAccount($http);
    await authStore.logout();
  }
  catch {
    toastStore.add({ type: 'error', text: t('unable_to_delete') });
    formBusy.value = false;
  }
}
</script>

<style scoped>
main p {
  margin-bottom: var(--mbl-space-md);
}
</style>
