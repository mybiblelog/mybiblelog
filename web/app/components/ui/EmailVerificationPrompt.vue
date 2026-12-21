<template>
  <div
    v-if="visible"
    class="mbl-notification email-verification-prompt"
    :class="overdue ? 'mbl-notification--danger' : 'mbl-notification--warning'"
    data-testid="email-verification-prompt"
  >
    <p>
      {{ overdue ? t('overdue_text', { email }) : t('pending_text', { email, date: deadlineText }) }}
    </p>
    <div class="mbl-button-group">
      <button class="mbl-button mbl-button--sm mbl-button--primary" :disabled="sending" @click.prevent="startVerification">
        {{ t('verify_now') }}
      </button>
      <NuxtLink class="mbl-button mbl-button--sm" :to="localePath('settings-email')">
        {{ t('change_email') }}
      </NuxtLink>
      <button v-if="overdue" class="mbl-button mbl-button--sm mbl-button--text" @click.prevent="authStore.logout()">
        {{ t('sign_out') }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getEmailVerificationStatus, resendVerificationEmail } from '@mybiblelog/shared';
import { useAuthStore } from '~/stores/auth';
import { useAuthCodeStore } from '~/stores/auth-code';

const props = withDefaults(defineProps<{ overdue?: boolean }>(), { overdue: false });

const { t, locale } = useI18n();
const localePath = useLocalePath();
const authStore = useAuthStore();
const authCodeStore = useAuthCodeStore();
const { $http } = useNuxtApp();

// The deadline is formatted in the browser's time zone, so render after mount
// to keep the server and client markup identical.
const mounted = ref(false);
onMounted(() => { mounted.value = true; });

const sending = ref(false);

const email = computed(() => authStore.user?.email ?? '');
const status = computed(() => getEmailVerificationStatus(authStore.user));
const visible = computed(() => mounted.value && authStore.loggedIn
  && status.value === (props.overdue ? 'overdue' : 'pending'));

const deadlineText = computed(() => {
  const deadline = authStore.user?.emailVerificationDeadline;
  return deadline
    ? new Intl.DateTimeFormat(locale.value, { month: 'long', day: 'numeric' }).format(new Date(deadline))
    : '';
});

// Codes expire minutes after they're sent, so the one from signup is usually
// stale by now: send a fresh one (the API ignores repeats inside its cooldown).
async function startVerification() {
  sending.value = true;
  try {
    await resendVerificationEmail($http, { email: email.value, locale: locale.value });
  }
  catch {
    // A code already in the inbox can still be entered.
  }
  finally {
    sending.value = false;
  }
  authCodeStore.open({ flow: 'verify-email', email: email.value });
}
</script>

<style scoped>
.email-verification-prompt {
  margin-bottom: var(--mbl-space-md);
}
</style>

<i18n lang="json">
{
  "en": {
    "pending_text": "Verify your email address ({email}) by {date} to keep using My Bible Log. It's how you can recover your account.",
    "overdue_text": "Verify your email address ({email}) to keep using My Bible Log. Your reading log is saved and waiting for you.",
    "verify_now": "Verify now",
    "change_email": "Change email",
    "sign_out": "Sign out"
  },
  "de": {
    "pending_text": "Bestätigen Sie Ihre E-Mail-Adresse ({email}) bis zum {date}, um My Bible Log weiter zu nutzen. Nur so können Sie Ihr Konto wiederherstellen.",
    "overdue_text": "Bestätigen Sie Ihre E-Mail-Adresse ({email}), um My Bible Log weiter zu nutzen. Ihr Leseprotokoll ist gespeichert und wartet auf Sie.",
    "verify_now": "Jetzt bestätigen",
    "change_email": "E-Mail ändern",
    "sign_out": "Abmelden"
  },
  "es": {
    "pending_text": "Verifica tu correo electrónico ({email}) antes del {date} para seguir usando My Bible Log. Así podrás recuperar tu cuenta.",
    "overdue_text": "Verifica tu correo electrónico ({email}) para seguir usando My Bible Log. Tu registro de lectura está guardado y te espera.",
    "verify_now": "Verificar ahora",
    "change_email": "Cambiar correo",
    "sign_out": "Cerrar sesión"
  },
  "fr": {
    "pending_text": "Vérifiez votre adresse e-mail ({email}) avant le {date} pour continuer à utiliser My Bible Log. C'est ce qui vous permet de récupérer votre compte.",
    "overdue_text": "Vérifiez votre adresse e-mail ({email}) pour continuer à utiliser My Bible Log. Votre journal de lecture est enregistré et vous attend.",
    "verify_now": "Vérifier maintenant",
    "change_email": "Changer d'e-mail",
    "sign_out": "Se déconnecter"
  },
  "ko": {
    "pending_text": "My Bible Log를 계속 사용하려면 {date}까지 이메일 주소({email})를 인증해 주세요. 계정을 복구하려면 인증이 필요합니다.",
    "overdue_text": "My Bible Log를 계속 사용하려면 이메일 주소({email})를 인증해 주세요. 읽기 기록은 안전하게 저장되어 있습니다.",
    "verify_now": "지금 인증하기",
    "change_email": "이메일 변경",
    "sign_out": "로그아웃"
  },
  "pt": {
    "pending_text": "Verifique seu e-mail ({email}) até {date} para continuar usando o My Bible Log. É assim que você pode recuperar sua conta.",
    "overdue_text": "Verifique seu e-mail ({email}) para continuar usando o My Bible Log. Seu registro de leitura está salvo esperando por você.",
    "verify_now": "Verificar agora",
    "change_email": "Alterar e-mail",
    "sign_out": "Sair"
  },
  "uk": {
    "pending_text": "Підтвердіть свою електронну адресу ({email}) до {date}, щоб і далі користуватися My Bible Log. Так ви зможете відновити свій обліковий запис.",
    "overdue_text": "Підтвердіть свою електронну адресу ({email}), щоб і далі користуватися My Bible Log. Ваш журнал читання збережено.",
    "verify_now": "Підтвердити зараз",
    "change_email": "Змінити email",
    "sign_out": "Вийти"
  }
}
</i18n>
