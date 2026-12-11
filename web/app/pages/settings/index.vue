<template>
  <div>
    <h1 class="mbl-title mbl-title--4">
      {{ tc('nav.account') }}
    </h1>
    <div class="mbl-content">
      <p>
        <em>{{ authStore.user?.email }}</em>
      </p>
      <p>
        <NuxtLink class="mbl-button mbl-button--primary" :to="localePath('settings-email')">
          {{ ta('change_email') }}
        </NuxtLink>
      </p>
    </div>
    <template v-if="authStore.user?.hasLocalAccount">
      <h2 class="mbl-title mbl-title--4">
        {{ tc('form.password') }}
      </h2>
      <div class="mbl-content">
        <p>{{ t('you_can_change_your_password_below') }}</p>
        <p>
          <NuxtLink class="mbl-button mbl-button--primary" :to="localePath('settings-password')">
            {{ ta('change_password') }}
          </NuxtLink>
        </p>
      </div>
    </template>
    <h2 class="mbl-title mbl-title--4">
      {{ t('sessions') }}
    </h2>
    <div class="mbl-content">
      <p>{{ t('log_out_all_description') }}</p>
      <p>
        <button
          class="mbl-button mbl-button--danger"
          :disabled="!mounted || busy"
          @click="logOutAllSessions"
        >
          {{ t('log_out_all') }}
        </button>
      </p>
    </div>
    <h2 class="mbl-title mbl-title--4">
      {{ ts('sections.delete_account') }}
    </h2>
    <div class="mbl-content">
      <p>{{ t('you_are_in_control') }}</p>
      <p>
        <NuxtLink :to="localePath('settings-delete-account')">
          {{ t('learn_more') }}
        </NuxtLink>
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useAuthStore } from '~/stores/auth';
import { useDialogStore } from '~/stores/dialog';
import { useToastStore } from '~/stores/toast';

definePageMeta({ middleware: ['auth'] });
useHead({ meta: [{ name: 'robots', content: 'noindex' }] });

const { t } = useTranslation('settings', { keyPrefix: 'settingsPage' });
const { t: ta } = useTranslation('auth');
const { t: tc } = useTranslation('common');
const { t: ts } = useTranslation('settings');
const localePath = useLocalePath();
const authStore = useAuthStore();
const dialogStore = useDialogStore();
const toastStore = useToastStore();
const { $http } = useNuxtApp();

// Guard against double-submits and against interacting before hydration
// (mirrors the disabled-until-mounted pattern used across settings pages).
const mounted = ref(false);
onMounted(() => { mounted.value = true; });
const busy = ref(false);

async function logOutAllSessions() {
  if (busy.value) { return; }
  const confirmed = await dialogStore.confirm({
    title: t('log_out_all'),
    message: t('log_out_all_confirm'),
    confirmButtonText: t('log_out_all_confirm_button'),
    confirmButtonType: 'danger',
    cancelButtonText: tc('actions.cancel'),
  });
  if (!confirmed) { return; }

  busy.value = true;
  try {
    // The endpoint bumps tokenVersion (revoking other devices) and re-mints this
    // device's cookie, so we stay signed in — no redirect.
    await $http.post('/api/auth/logout-all');
    toastStore.add({ type: 'success', text: t('log_out_all_success') });
  }
  catch {
    toastStore.add({ type: 'error', text: t('log_out_all_error') });
  }
  finally {
    busy.value = false;
  }
}
</script>
