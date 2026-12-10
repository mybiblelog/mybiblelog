import { useState } from "react";
import { useAuth, useSignedOutEmail } from "@/src/stores/auth";
import {
  type ConnectionStatus,
  useCanReachServer,
  useConnectionStatus,
} from "@/src/stores/connectivity";
import { useT } from "@/src/i18n/LocaleProvider";
import { spacing, useTheme } from "@/src/design";
import {
  Button,
  Card,
  ConfirmDialog,
  ConnectionNotice,
  Icon,
  ListItem,
  Screen,
  ScreenHeader,
  Text,
} from "@/src/components";
import { router } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import type { TranslationKey } from "@/src/i18n";

const CONNECTIVITY_TEXT_KEYS: Record<ConnectionStatus, TranslationKey> = {
  online: "connectivity_online",
  "device-offline": "connectivity_offline",
  "server-unreachable": "connectivity_server_unreachable",
  unknown: "connectivity_unknown",
};

export default function AccountSettings() {
  const t = useT();
  const { colors } = useTheme();
  const { state: authState, logout } = useAuth();
  const signedOutEmail = useSignedOutEmail();
  const [logoutConfirmVisible, setLogoutConfirmVisible] = useState(false);
  const connectionStatus = useConnectionStatus();
  // `unknown` (no connectivity signal yet) keeps the sign-in actions available
  // rather than pre-emptively blocking them.
  const canReachServer = useCanReachServer();

  const connectivityText = t(CONNECTIVITY_TEXT_KEYS[connectionStatus]);

  return (
    <Screen testID="screen.settings.account">
      <ScreenHeader padded back title={t("settings_section_account")} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="label" color="mutedText" style={styles.sectionLabel}>
          {t("settings_connectivity_label")}
        </Text>
        <Card>
          <Text variant="bodyStrong">{connectivityText}</Text>
        </Card>

        <Text variant="label" color="mutedText" style={styles.sectionLabel}>
          {t("settings_auth_label")}
        </Text>
        <Card>
          {authState.status === "loading" ? (
            <Text variant="body" color="mutedText">
              {t("auth_loading")}
            </Text>
          ) : authState.status === "authenticated" ? (
            <>
              <View style={styles.authStatusRow}>
                <Icon name="checkmark-circle-outline" size={22} color="success" />
                <View style={styles.authStatusTextCol}>
                  <Text variant="bodyStrong">{t("auth_logged_in_label")}</Text>
                  <Text variant="caption" color="mutedText">
                    {t("auth_logged_in_as")} {authState.session.user.email}
                  </Text>
                </View>
              </View>
              <Button
                label={t("account_change_email")}
                testID="settings.change-email"
                variant="secondary"
                size="sm"
                leftIcon="mail-outline"
                fullWidth
                onPress={() => router.push("/settings/change-email")}
                style={styles.authActionButtonSpacing}
              />
              <Button
                label={t("auth_logout")}
                testID="settings.logout"
                variant="destructive"
                size="sm"
                leftIcon="log-out-outline"
                fullWidth
                onPress={() => setLogoutConfirmVisible(true)}
                style={styles.authActionButtonSpacing}
              />
            </>
          ) : signedOutEmail ? (
            // A session that ended without a logout: say so, and who they were,
            // so it doesn't read as "you have no account".
            <>
              <View style={styles.authStatusRow}>
                <Icon name="alert-circle-outline" size={22} color="destructive" />
                <View style={styles.authStatusTextCol}>
                  <Text variant="bodyStrong" color="destructive">
                    {t("auth_session_expired_title")}
                  </Text>
                  <Text variant="caption" color="mutedText">
                    {t("auth_session_expired_body", { email: signedOutEmail })}
                  </Text>
                </View>
              </View>
              {!canReachServer ? (
                <ConnectionNotice
                  offlineText={t("auth_login_requires_connection")}
                  unreachableText={t("auth_login_requires_server")}
                />
              ) : (
                <Button
                  label={t("auth_sign_in_again")}
                  testID="settings.sign-in-again"
                  leftIcon="log-in-outline"
                  fullWidth
                  onPress={() => router.push("/login")}
                  style={styles.authActionButtonSpacing}
                />
              )}
            </>
          ) : (
            <>
              <View style={styles.authStatusRow}>
                <Icon name="alert-circle-outline" size={22} color="destructive" />
                <View style={styles.authStatusTextCol}>
                  <Text variant="bodyStrong" color="destructive">
                    {t("auth_not_logged_in")}
                  </Text>
                  <Text variant="caption" color="mutedText">
                    {t("auth_offline_sync_hint")}
                  </Text>
                </View>
              </View>
              {!canReachServer ? (
                <ConnectionNotice
                  offlineText={t("auth_login_requires_connection")}
                  unreachableText={t("auth_login_requires_server")}
                />
              ) : (
                <>
                  <Button
                    label={t("auth_login")}
                    testID="settings.login"
                    leftIcon="log-in-outline"
                    fullWidth
                    onPress={() => router.push("/login")}
                    style={styles.authActionButtonSpacing}
                  />
                  {/* Make clear an account can be created here, not only used —
                      a Login-only card implies you must already have one. */}
                  <Button
                    label={t("auth_create_account")}
                    testID="settings.register"
                    variant="secondary"
                    leftIcon="person-add-outline"
                    fullWidth
                    onPress={() => router.push("/register")}
                    style={styles.authActionButtonSpacing}
                  />
                </>
              )}
            </>
          )}
        </Card>

        {authState.status === "authenticated" && (
          <>
            <Text variant="label" color="mutedText" style={styles.sectionLabel}>
              {t("account_danger_zone_label")}
            </Text>
            <ListItem
              title={t("account_delete_button")}
              titleColor="destructive"
              variant="plain"
              style={{ backgroundColor: colors.surfaceMuted }}
              onPress={() => router.push("/settings/delete-account")}
              testID="settings.delete-account"
            />
          </>
        )}

        <ConfirmDialog
          visible={logoutConfirmVisible}
          title={t("auth_logout_confirm_title")}
          message={t("auth_logout_confirm_message")}
          confirmLabel={t("auth_logout")}
          cancelLabel={t("cancel")}
          confirmTestID="settings.logout-confirm"
          onConfirm={() => {
            setLogoutConfirmVisible(false);
            void logout();
          }}
          onCancel={() => setLogoutConfirmVisible(false)}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.pageGutter, paddingBottom: spacing.listBottom },
  sectionLabel: { marginTop: spacing.sm, marginBottom: spacing.xs },
  authStatusRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  authStatusTextCol: { flex: 1, gap: spacing["2xs"] },
  authActionButtonSpacing: { marginTop: spacing.sm },
});
