<template>
  <main>
    <div class="content-column">
      <header class="page-header">
        <h1 class="mbl-title mbl-title--3">
          {{ t('unsubscribe') }}
        </h1>
      </header>
      <div class="mbl-content">
        <template v-if="complete">
          <i18n-t scope="global" :keypath="scopedKey('success')" tag="p">
            <template #email>
              <strong>{{ email }}</strong>
            </template>
          </i18n-t>
          <p>
            <NuxtLink class="mbl-button mbl-button--primary" :to="localePath('settings-reminder')">
              {{ t('update_preferences') }}
            </NuxtLink>
          </p>
        </template>
        <template v-else>
          <template v-if="errorMsg">
            <p class="mbl-text-danger">
              {{ t('client_error.title') }}
            </p>
            <p>{{ t('client_error.p1') }}</p>
            <p>{{ t('client_error.p2') }}</p>
            <p>{{ t('client_error.p3') }}</p>
            <p>
              <NuxtLink class="mbl-button mbl-button--primary" :to="localePath('settings-reminder')">
                {{ t('update_preferences') }}
              </NuxtLink>
            </p>
          </template>
          <template v-else>
            <p>{{ t('unsubscribing_you') }}</p>
          </template>
        </template>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
import { ApiError } from '~/helpers/api-error';

useHead({ meta: [{ name: 'robots', content: 'noindex' }] });

const localePath = useLocalePath();
const { t, scopedKey } = useComponentI18n('pages/daily-reminder-unsubscribe');

const complete = ref(false);
const errorMsg = ref('');
const email = ref('');

onMounted(async () => {
  const code = new URL(window.location.href).searchParams.get('code');
  if (!code) {
    await navigateTo(localePath('index'));
    return;
  }
  try {
    const { $http } = useNuxtApp();
    const { data } = await $http.post<{ email: string }>(`/api/reminders/daily-reminder/unsubscribe/${code}`);
    complete.value = true;
    email.value = data.email;
  }
  catch (err) {
    if (err instanceof ApiError) {
      errorMsg.value = [t('server_error.p1'), t('server_error.p2'), t('server_error.p3')].join(' ');
    }
    else {
      errorMsg.value = t('there_was_an_error');
    }
  }
});
</script>
