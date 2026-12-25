import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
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
import { loginSchema, type LoginInput } from "@/lib/validation";

const LOCK_ICON = require("../../../assets/lock/dynamic/color.png");

export default function LoginScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (rawValues: LoginInput) => {
    setFormError(null);
    const parsed = loginSchema.safeParse(rawValues);

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === "email" || field === "password") {
          setError(field, { message: issue.message });
        }
      }
      return;
    }

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (error) {
        setFormError(formatErrorMessage(error, "Failed to sign in"));
      }
    } catch (err) {
      setFormError(formatErrorMessage(err, "Failed to sign in"));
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
            {router.canGoBack() ? (
              <Pressable
                onPress={() => router.back()}
                style={[styles.backButton, { backgroundColor: theme.background }]}>
                <Ionicons color={theme.text} name="chevron-back" size={18} />
              </Pressable>
            ) : null}

            <View style={styles.heroHeader}>
              <Image contentFit="contain" source={LOCK_ICON} style={styles.lockImage} />
              <ThemedText style={styles.title} type="subtitle">
                Log in
              </ThemedText>
              <ThemedText style={styles.subtitle} type="small" themeColor="textSecondary">
                Enter your email and password to securely access your account and manage your deals.
              </ThemedText>
            </View>

            {formError ? (
              <View style={styles.errorBanner}>
                <ThemedText style={[styles.errorText, { color: theme.danger }]} type="small">
                  {formError}
                </ThemedText>
              </View>
            ) : null}

            <View style={styles.inputs}>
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

              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <AuthInput
                    autoCapitalize="none"
                    autoComplete="password"
                    error={errors.password?.message}
                    icon="lock-closed-outline"
                    isPassword
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="Password"
                    value={value}
                  />
                )}
              />

              <View style={styles.forgotRow}>
                <Link href="/(auth)/forgot-password">
                  <ThemedText style={{ color: theme.primary }} type="smallBold">
                    Forgot Password
                  </ThemedText>
                </Link>
              </View>
            </View>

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
                  Login
                </ThemedText>
              )}
            </Pressable>

            <View style={styles.footer}>
              <ThemedText type="small" themeColor="textSecondary">
                Don&apos;t have an account?{" "}
              </ThemedText>
              <Link
                href={{
                  pathname: "/(auth)/register",
                  params: redirect ? { redirect } : undefined,
                }}>
                <ThemedText style={{ color: theme.primary }} type="smallBold">
                  Sign Up here
                </ThemedText>
              </Link>
            </View>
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
  inputs: {
    gap: Spacing.two + 4,
  },
  forgotRow: {
    alignItems: "flex-end",
    paddingHorizontal: Spacing.one,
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
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: Spacing.one,
  },
});
