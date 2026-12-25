import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { AuthInput } from "@/components/ui/AuthInput";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatErrorMessage } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import { forgotPasswordSchema, type ForgotPasswordInput } from "@/lib/validation";

const LOCK_ICON = require("../../../assets/lock/dynamic/color.png");

export default function ForgotPasswordScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    defaultValues: { email: "" },
  });

  const onSubmit = async (rawValues: ForgotPasswordInput) => {
    setFormError(null);
    const parsed = forgotPasswordSchema.safeParse(rawValues);

    if (!parsed.success) {
      setError("email", { message: parsed.error.issues[0]?.message ?? "Enter a valid email" });
      return;
    }

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email);
      if (error) {
        setFormError(formatErrorMessage(error, "Failed to send reset link"));
        return;
      }
      setSentEmail(parsed.data.email);
    } catch (err) {
      setFormError(formatErrorMessage(err, "Failed to send reset link"));
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundElement }]}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.keyboardView}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled">
            <Pressable
              onPress={() => router.back()}
              style={[styles.backButton, { backgroundColor: theme.background }]}>
              <Ionicons color={theme.text} name="chevron-back" size={18} />
            </Pressable>

            <View style={styles.heroHeader}>
              <Image contentFit="contain" source={LOCK_ICON} style={styles.lockImage} />
              <ThemedText style={styles.title} type="subtitle">
                Forgot Password
              </ThemedText>
              <ThemedText style={styles.subtitle} type="small" themeColor="textSecondary">
                Enter your email address to receive a reset link and regain access to your account.
              </ThemedText>
            </View>

            {formError ? (
              <View style={styles.errorBanner}>
                <ThemedText style={[styles.errorText, { color: theme.danger }]} type="small">
                  {formError}
                </ThemedText>
              </View>
            ) : null}

            {sentEmail ? (
              <View style={styles.successBanner}>
                <ThemedText style={[styles.successText, { color: theme.success }]} type="small">
                  Reset link sent to {sentEmail}. Check your inbox to set a new password.
                </ThemedText>
              </View>
            ) : (
              <>
                <Controller
                  control={control}
                  name="email"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <AuthInput
                      autoCapitalize="none"
                      autoComplete="email"
                      error={errors.email?.message}
                      icon="mail-outline"
                      keyboardType="email-address"
                      onBlur={onBlur}
                      onChangeText={onChange}
                      placeholder="Email address"
                      value={value}
                    />
                  )}
                />

                <Pressable
                  disabled={isSubmitting}
                  onPress={() => {
                    void handleSubmit(onSubmit)();
                  }}
                  style={[
                    styles.button,
                    { backgroundColor: theme.primary, opacity: isSubmitting ? 0.6 : 1 },
                  ]}>
                  {isSubmitting ? (
                    <ActivityIndicator color={theme.primaryText} />
                  ) : (
                    <ThemedText type="smallBold" style={{ color: theme.primaryText }}>
                      Continue
                    </ThemedText>
                  )}
                </Pressable>
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: {
    flex: 1,
    alignSelf: "center",
    width: "100%",
    maxWidth: MaxContentWidth,
  },
  keyboardView: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  heroHeader: {
    alignItems: "center",
    gap: Spacing.one,
    marginTop: Spacing.two,
    marginBottom: Spacing.one,
  },
  lockImage: {
    width: 88,
    height: 88,
    marginBottom: Spacing.one,
  },
  title: {
    textAlign: "center",
    fontWeight: "700",
  },
  subtitle: {
    textAlign: "center",
    maxWidth: 320,
  },
  button: {
    borderRadius: 999,
    paddingVertical: Spacing.three,
    alignItems: "center",
    justifyContent: "center",
    marginTop: Spacing.one,
  },
  errorBanner: {
    backgroundColor: "rgba(220, 38, 38, 0.1)",
    borderRadius: 14,
    padding: Spacing.three,
  },
  errorText: { textAlign: "center" },
  successBanner: {
    backgroundColor: "rgba(21, 128, 61, 0.1)",
    borderRadius: 14,
    padding: Spacing.three,
  },
  successText: { textAlign: "center" },
});
