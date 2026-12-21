import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { resendVerification } from "@/src/api/authApi";
import { useLocale, useT } from "@/src/i18n/LocaleProvider";
import { spacing } from "@/src/design";
import { Button, Text } from "@/src/components/atoms";
import { refreshEmailVerification, useSessionEmail } from "@/src/stores/emailVerification";
import { AuthCodeForm } from "./AuthCodeForm";

type Props = {
  text: string;
  /** The caller already sent a code, so start at code entry. */
  codeAlreadySent?: boolean;
  onVerified?: () => void;
  testIDPrefix: string;
};

/**
 * Sends a fresh verification code and collects it. The code from signup expires
 * within minutes, so a later visit always needs a new one; the API ignores
 * repeats inside its resend cooldown.
 */
export function EmailVerificationPanel({
  text,
  codeAlreadySent = false,
  onVerified,
  testIDPrefix,
}: Props) {
  const t = useT();
  const { locale } = useLocale();
  const email = useSessionEmail() ?? "";
  const [codeSent, setCodeSent] = useState(codeAlreadySent);
  const [sending, setSending] = useState(false);

  async function sendCode() {
    if (!email) return;
    setSending(true);
    // A failed send still lets a code already in the inbox be entered.
    await resendVerification(email, locale);
    setSending(false);
    setCodeSent(true);
  }

  return (
    <View>
      <Text variant="body" color="mutedText" style={styles.text}>
        {text}
      </Text>
      {codeSent ? (
        <AuthCodeForm
          flow="verify-email"
          email={email}
          onDone={() => {
            void refreshEmailVerification();
            onVerified?.();
          }}
          testIDPrefix={`${testIDPrefix}.code`}
        />
      ) : (
        <Button
          label={t("email_verify_now")}
          testID={`${testIDPrefix}.send`}
          onPress={sendCode}
          loading={sending}
          fullWidth
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { marginBottom: spacing.md },
});
