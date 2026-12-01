<template>
  <main>
    <div class="content-column">
      <h1 class="mbl-title">
        {{ t('verifying_email') }}
      </h1>
      <p v-if="error">
        {{ $terr(error) }}
      </p>
      <p v-else>
        {{ t('one_moment_please') }}
      </p>
    </div>
  </main>
</template>

<script setup lang="ts">
import { verifyEmail } from '@mybiblelog/shared';
import { ApiError, UnknownApiError } from '~/helpers/api-error';
import type { ApiErrorDetail } from '~/helpers/api-error';
import mapFormErrors from '~/helpers/map-form-errors';
import { useAuthStore } from '~/stores/auth';
import { postAuthEvent } from '~/composables/auth-channel';

definePageMeta({ middleware: ['auth'], auth: 'guest' });

const { t } = useComponentI18n('pages/verify-email');
useHead({ title: () => t('verify_email'), meta: [{ name: 'robots', content: 'noindex' }] });

const localePath = useLocalePath();
const router = useRouter();
const authStore = useAuthStore();
const { $http, $terr } = useNuxtApp();

const error = ref<ApiErrorDetail | null>(null);

onMounted(async () => {
  const params = new URL(window.location.href).searchParams;
  const code = params.get('code');
  const email = params.get('email');
  // The link now carries both the code and the account email (a short code is
  // not globally unique). Missing either means it isn't a usable link.
  if (!code || !email) {
    await router.push(localePath('login'));
    return;
  }

  try {
    await verifyEmail($http, { email, code });
    // If successful, automatically log the user in
    await authStore.refreshUser();
    // Notify any tab waiting on the code modal for this flow.
    postAuthEvent({ type: 'completed', flow: 'verify-email', email });
    await router.push(localePath('start'));
  }
  catch (err) {
    const formErrors = mapFormErrors(err instanceof ApiError ? err : new UnknownApiError());
    error.value = formErrors._form ?? null;
  }
});
</script>
