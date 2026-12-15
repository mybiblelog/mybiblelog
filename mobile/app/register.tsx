import { mapFormErrors } from "@/src/api/apiError";
import { registerAccount } from "@/src/api/authApi";
import { useAuth } from "@/src/stores/auth";
import { useCanReachServer } from "@/src/stores/connectivity";
import { signInWithGoogle } from "@/src/auth/googleSignIn";
import { useLocale, useT } from "@/src/i18n/LocaleProvider";
import { translateApiError } from "@/src/i18n/translateApiError";
import { spacing, useTheme } from "@/src/design";
import {
  AuthCodeForm,
  BackgroundPattern,
  Button,
  ConnectionNotice,
  GoogleSignInButton,
  InputField,
  OnboardingFrame,
  Text,
} from "@/src/components";
import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";

export default function Register() {
  const t = useT();
  const { locale } = useLocale();
  const { colors } = useTheme();
  const { loginWithEmailPassword, finishGoogleLogin, establishSession } = useAuth();
  const canReachServer = useCanReachServer();

  const [step, setStep] = useState<"form" | "verify">("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function goHome() {
    router.replace("/");
  }

  // Signing up with Google creates the account on first sign-in, so the same
  // flow serves both new and returning users (mirrors the login screen).
  async function onGoogleLogin() {
    if (isSubmitting || !canReachServer) return;
    setError(null);
    setEmailError(null);
    setPasswordError(null);
    setIsSubmitting(true);
    try {
      const result = await signInWithGoogle();
      if (result.ok === "cancelled") {
        // User dismissed the Google sheet — stay quiet, no error.
        setIsSubmitting(false);
        return;
      }
      if (!result.ok) {
        setIsSubmitting(false);
        setError(t("auth_generic_error"));
        return;
      }

      const login = await finishGoogleLogin(result.idToken, locale);
      setIsSubmitting(false);
      if (login.ok) {
        goHome();
        return;
      }
      setError(t("auth_generic_error"));
    } catch {
      setIsSubmitting(false);
      setError(t("auth_generic_error"));
    }
  }

  async function onRegister() {
    if (isSubmitting || !canReachServer) return;
    setError(null);
    setEmailError(null);
    setPasswordError(null);

    const trimmedEmail = email.trim();
    let hasFieldError = false;
    if (!trimmedEmail) {
      setEmailError(t("auth_email_required"));
      hasFieldError = true;
    }
    if (!password) {
      setPasswordError(t("auth_password_required"));
      hasFieldError = true;
    }
    if (hasFieldError) return;

    setIsSubmitting(true);
    try {
      const reg = await registerAccount(trimmedEmail, password, locale);
      if (!reg.ok) {
        const fieldMap = mapFormErrors(reg.error);
        setEmailError(fieldMap.email ? translateApiError(t, fieldMap.email) : null);
        setPasswordError(fieldMap.password ? translateApiError(t, fieldMap.password) : null);
        const formMessage = fieldMap._form ? translateApiError(t, fieldMap._form) : null;
        if (formMessage) setError(formMessage);
        else if (!fieldMap.email && !fieldMap.password) setError(t("auth_generic_error"));
        return;
      }

      if (reg.session) {
        await establishSession(reg.session.token, reg.session.email);
        goHome();
        return;
      }

      // No session means the address is already registered, or an older server
      // that doesn't sign new accounts in: try the password, and show the code
      // step if the account still needs verifying.
      const login = await loginWithEmailPassword(trimmedEmail, password);
      if (login.ok) {
        goHome();
        return;
      }
      if (mapFormErrors(login.error)._form?.code === "verify_email") {
        setStep("verify");
        return;
      }
      setError(t("auth_generic_error"));
    } catch {
      setError(t("auth_generic_error"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <OnboardingFrame>
      <BackgroundPattern />
      <KeyboardAvoidingView
        testID="screen.register"
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text variant="title" style={styles.title}>
            {t("register_title")}
          </Text>

          {step === "form" ? (
            <>
              <Text variant="body" color="mutedText" style={styles.subtitle}>
                {t("register_hint")}
              </Text>

              {!!error && (
                <Text variant="bodyStrong" color="destructive" style={styles.error}>
                  {error}
                </Text>
              )}

              <View style={styles.form}>
                <InputField
                  label={t("auth_email")}
                  testID="register.email"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  autoComplete="email"
                  autoCorrect={false}
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  editable={!isSubmitting}
                  error={emailError ?? undefined}
                />
                <InputField
                  label={t("auth_password")}
                  testID="register.password"
                  value={password}
                  onChangeText={setPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  secureTextEntry
                  textContentType="newPassword"
                  editable={!isSubmitting}
                  onSubmitEditing={onRegister}
                  returnKeyType="go"
                  error={passwordError ?? undefined}
                />
              </View>

              <ConnectionNotice
                testID="register.connection-notice"
                offlineText={t("auth_register_requires_connection")}
                unreachableText={t("auth_register_requires_server")}
              />

              <Button
                label={t("register_submit")}
                testID="register.submit"
                onPress={onRegister}
                loading={isSubmitting}
                disabled={!canReachServer}
                fullWidth
              />

              <View style={styles.divider}>
                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                <Text variant="caption" color="mutedText" style={styles.dividerText}>
                  {t("login_divider_or")}
                </Text>
                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              </View>

              <GoogleSignInButton
                label={t("login_with_google")}
                testID="register.google"
                onPress={onGoogleLogin}
                disabled={isSubmitting || !canReachServer}
                fullWidth
              />

              <Button
                label={t("register_have_account")}
                variant="ghost"
                onPress={() => router.replace("/login")}
                style={styles.secondaryButton}
              />
            </>
          ) : (
            <AuthCodeForm
              flow="verify-email"
              email={email.trim()}
              onDone={goHome}
              testIDPrefix="register.code"
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flexGrow: 1, paddingHorizontal: spacing.pageGutter, justifyContent: "center" },
  title: { marginBottom: spacing.xs },
  subtitle: { marginBottom: spacing.sm },
  error: { marginBottom: spacing.sm },
  form: { gap: spacing.sm, marginBottom: spacing.sm },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: spacing.md,
  },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerText: { marginHorizontal: spacing.sm },
  secondaryButton: { marginTop: spacing.sm },
});
