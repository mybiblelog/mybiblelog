<template>
  <main>
    <div class="content-column">
      <h1 class="mbl-title">
        {{ t('change_email') }}
      </h1>
      <div v-if="busy" class="mbl-content">
        <p>{{ t('confirming_your_new_email_address') }}</p>
      </div>
      <div v-if="codeExpired" class="mbl-content">
        <p>{{ t('your_email_change_request_has_expired') }}</p>
        <p>{{ t('please_go_to_your_settings_and_try_changing_your_email_address_again') }}</p>
      </div>
      <div v-if="serverError" class="mbl-content">
        <p>{{ t('there_was_an_error_changing_your_email_address') }}</p>
        <p>{{ serverError }}</p>
        <p>{{ t('please_go_to_your_settings_and_try_changing_your_email_address_again') }}</p>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
import { completeEmailChange } from '@mybiblelog/shared';
import { ApiError, UnknownApiError } from '~/helpers/api-error';
import mapFormErrors from '~/helpers/map-form-errors';
import { useToastStore } from '~/stores/toast';
import { useAuthStore } from '~/stores/auth';
import { postAuthEvent } from '~/composables/auth-channel';

// NO auth middleware -- this page must be reachable via email link for both
// authenticated and unauthenticated users.

const { t } = useComponentI18n('pages/change-email');
useHead({ title: () => t('change_email'), meta: [{ name: 'robots', content: 'noindex' }] });

const localePath = useLocalePath();
const router = useRouter();
const { $http, $terr } = useNuxtApp();

const busy = ref(true);
const codeExpired = ref(false);
const serverError = ref('');

onMounted(async () => {
  const params = new URL(window.location.href).searchParams;
  const code = params.get('code');
  // The link embeds the account's CURRENT email (which holds the pending code).
  const email = params.get('email');
  if (!code || !email) {
    await router.push(localePath('settings-email'));
    return;
  }

  try {
    await completeEmailChange($http, { email, code });
  }
  catch (err) {
    const apiError = err instanceof ApiError ? err : new UnknownApiError();
    const errorDetail = apiError.errors?.[0] ?? mapFormErrors(apiError)._form;
    // An expired/invalid code surfaces the dedicated "expired" copy; anything
    // else shows the generic error message.
    if (errorDetail?.code === 'verification_code_expired') {
      codeExpired.value = true;
    }
    else {
      serverError.value = errorDetail ? $terr(errorDetail) : '';
    }
    busy.value = false;
    return;
  }

  useToastStore().add({ type: 'success', text: t('your_email_address_was_updated_successfully') });

  // Reload user now that the auth cookie should reflect the new email.
  await useAuthStore().refreshUser();
  // Notify any tab waiting on the code modal for this flow.
  postAuthEvent({ type: 'completed', flow: 'change-email', email });

  await router.push(localePath('settings'));
});
</script>
