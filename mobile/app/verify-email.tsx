import { router } from "expo-router";
import { ScrollView, StyleSheet } from "react-native";
import { useT } from "@/src/i18n/LocaleProvider";
import { spacing } from "@/src/design";
import { EmailVerificationPanel, Text } from "@/src/components";
import { useSessionEmail } from "@/src/stores/emailVerification";

export default function VerifyEmail() {
  const t = useT();
  const email = useSessionEmail() ?? "";

  return (
    <ScrollView
      testID="screen.verify-email"
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text variant="title" style={styles.title}>
        {t("email_verify_title")}
      </Text>
      <EmailVerificationPanel
        text={t("api_error_verify_email", { email })}
        codeAlreadySent
        onVerified={() => router.back()}
        testIDPrefix="verify-email"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, paddingHorizontal: spacing.pageGutter, paddingTop: spacing.md },
  title: { marginBottom: spacing.sm },
});
