import { type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useT } from "@/src/i18n/LocaleProvider";
import { spacing } from "@/src/design";
import { Button, Text } from "@/src/components/atoms";
import { Card } from "@/src/components/molecules";
import { Screen } from "@/src/components/layouts";
import { useAuth } from "@/src/stores/auth";
import { useEmailVerificationStatus, useSessionEmail } from "@/src/stores/emailVerification";
import { EmailVerificationPanel } from "./EmailVerificationPanel";

/**
 * Covers the app with a verify-or-sign-out screen once the grace period has
 * passed. The app stays mounted underneath: the deadline can pass mid-edit, and
 * unmounting would discard a draft whose save was just refused.
 */
export function EmailVerificationGate({ children }: { children: ReactNode }) {
  const t = useT();
  const { logout } = useAuth();
  const status = useEmailVerificationStatus();
  const email = useSessionEmail();

  const gated = status === "overdue" && !!email;

  return (
    <View style={styles.root}>
      <View
        style={styles.root}
        accessibilityElementsHidden={gated}
        importantForAccessibility={gated ? "no-hide-descendants" : "auto"}
      >
        {children}
      </View>
      {gated ? (
        <View style={StyleSheet.absoluteFill}>
          <Screen padded style={styles.screen} testID="screen.email-verification-gate">
            <Card>
              <Text variant="title" style={styles.title}>
                {t("email_verify_title")}
              </Text>
              <EmailVerificationPanel
                text={t("email_verify_overdue_text", { email })}
                testIDPrefix="email-verification-gate"
              />
              <Button
                label={t("auth_logout")}
                variant="ghost"
                onPress={() => void logout()}
                style={styles.logout}
              />
            </Card>
          </Screen>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  screen: { justifyContent: "center" },
  title: { marginBottom: spacing.sm },
  logout: { marginTop: spacing.sm },
});
