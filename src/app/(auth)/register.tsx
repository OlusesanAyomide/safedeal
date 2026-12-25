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
import { registerSchema, type RegisterInput } from "@/lib/validation";

const LOCK_ICON = require("../../../assets/lock/dynamic/color.png");

export default function RegisterScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const [formError, setFormError] = useState<string | null>(null);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (rawValues: RegisterInput) => {
    setFormError(null);
    const parsed = registerSchema.safeParse(rawValues);

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (
          field === "fullName" ||
          field === "email" ||
          field === "phone" ||
          field === "password" ||
          field === "confirmPassword"
        ) {
          setError(field, { message: issue.message });
        }
      }
      return;
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          data: {
            full_name: parsed.data.fullName,
            phone: parsed.data.phone,
          },
        },
      });

      if (error) {
        setFormError(formatErrorMessage(error, "Failed to create account"));
        return;
      }

      if (!data.session) {
        setNeedsEmailVerification(true);
      }
    } catch (err) {
      setFormError(formatErrorMessage(err, "Failed to create account"));
    }
  };

  if (needsEmailVerification) {
    return (
      <View style={[styles.container, { backgroundColor: theme.backgroundElement }]}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.scrollContent}>
            <View style={styles.heroHeader}>
              <Image contentFit="contain" source={LOCK_ICON} style={styles.lockImage} />
              <ThemedText style={styles.title} type="subtitle">
                Verify your email
              </ThemedText>
              <ThemedText style={styles.subtitle} type="small" themeColor="textSecondary">
                We sent a verification link to your email address. Open the link in your inbox,
                then come back here to sign in.
              </ThemedText>
            </View>
            <Link
              asChild
              href={{
                pathname: "/(auth)/login",
                params: redirect ? { redirect } : undefined,
              }}>
              <Pressable style={[styles.button, { backgroundColor: theme.primary }]}>
                <ThemedText type="smallBold" style={{ color: theme.primaryText }}>
                  I&apos;ve verified my email
                </ThemedText>
              </Pressable>
            </Link>
          </View>
        </SafeAreaView>
      </View>
    );
  }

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
                Create Account
              </ThemedText>
              <ThemedText style={styles.subtitle} type="small" themeColor="textSecondary">
                Create a new account to get started and enjoy protected Naira deals.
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
                name="fullName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <AuthInput
                    autoComplete="name"
                    error={errors.fullName?.message}
                    icon="person-outline"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="Name"
                    value={value}
                  />
                )}
              />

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
                name="phone"
                render={({ field: { onChange, onBlur, value } }) => (
                  <AuthInput
                    autoComplete="tel"
                    error={errors.phone?.message}
                    icon="call-outline"
                    keyboardType="phone-pad"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="Nigerian phone (optional)"
                    value={value ?? ""}
                  />
                )}
              />

              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <AuthInput
                    autoCapitalize="none"
                    autoComplete="new-password"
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

              <Controller
                control={control}
                name="confirmPassword"
                render={({ field: { onChange, onBlur, value } }) => (
                  <AuthInput
                    autoCapitalize="none"
                    autoComplete="new-password"
                    error={errors.confirmPassword?.message}
                    icon="lock-closed-outline"
                    isPassword
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="Confirm Password"
                    value={value}
                  />
                )}
              />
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
                  Create Account
                </ThemedText>
              )}
            </Pressable>

            <View style={styles.footer}>
              <ThemedText type="small" themeColor="textSecondary">
                Already have an account?{" "}
              </ThemedText>
              <Link
                href={{
                  pathname: "/(auth)/login",
                  params: redirect ? { redirect } : undefined,
                }}>
                <ThemedText style={{ color: theme.primary }} type="smallBold">
                  Sign In here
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
    marginTop: Spacing.one,
  },
  lockImage: {
    width: 84,
    height: 84,
    marginBottom: Spacing.half,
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
    gap: Spacing.two + 2,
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
