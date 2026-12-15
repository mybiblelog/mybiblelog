import { router } from "expo-router";
import { resendVerification } from "@/src/api/authApi";
import { useLocale, useT } from "@/src/i18n/LocaleProvider";
import {
  useEmailVerificationDeadline,
  useEmailVerificationStatus,
  useSessionEmail,
} from "@/src/stores/emailVerification";
import { InlineAlert } from "../molecules/InlineAlert";

/** Reminds a signed-in account with an unverified email to verify before its deadline. */
export function EmailVerificationAlert() {
  const t = useT();
  const { locale } = useLocale();
  const status = useEmailVerificationStatus();
  const deadline = useEmailVerificationDeadline();
  const email = useSessionEmail();

  if (status !== "pending" || !deadline || !email) return null;

  const date = new Intl.DateTimeFormat(locale, { month: "long", day: "numeric" }).format(
    new Date(deadline)
  );

  return (
    <InlineAlert
      testID="today.email-verification"
      icon="mail-outline"
      title={t("email_verify_title")}
      text={t("email_verify_pending_text", { email, date })}
      ctaLabel={t("email_verify_now")}
      onPressCta={() => {
        // The signup code has usually expired by now. The API ignores repeats
        // inside its resend cooldown, so the screen can open straight to code entry.
        void resendVerification(email, locale);
        router.push("/verify-email");
      }}
      secondaryCtaLabel={t("email_verify_change_email")}
      onPressSecondaryCta={() => router.push("/settings/change-email")}
    />
  );
}
