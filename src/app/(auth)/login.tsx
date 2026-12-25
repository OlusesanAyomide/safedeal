import { Link, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatErrorMessage } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import { loginSchema, type LoginInput } from "@/lib/validation";

export default function LoginScreen() {
  const theme = useTheme();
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
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.keyboardView}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled">
            <View style={styles.header}>
              <ThemedText type="subtitle">Sign in</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Enter your email and password to access your account.
              </ThemedText>
            </View>

            {formError ? (
              <View style={styles.errorBanner}>
                <ThemedText type="small" style={styles.errorText}>
                  {formError}
                </ThemedText>
              </View>
            ) : null}

            <View style={styles.field}>
              <ThemedText type="smallBold">Email address</ThemedText>
              <Controller
                control={control}
                name="email"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="you@example.com"
                    placeholderTextColor={theme.textSecondary}
                    style={[
                      styles.input,
                      { borderColor: theme.backgroundSelected, color: theme.text },
                    ]}
                    value={value}
                  />
                )}
              />
              {errors.email ? (
                <ThemedText type="small" style={styles.errorText}>
                  {errors.email.message}
                </ThemedText>
              ) : null}
            </View>

            <View style={styles.field}>
              <ThemedText type="smallBold">Password</ThemedText>
              <Controller
                control={control}
                name="password"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    autoCapitalize="none"
                    autoComplete="password"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="Enter your password"
                    placeholderTextColor={theme.textSecondary}
                    secureTextEntry
                    style={[
                      styles.input,
                      { borderColor: theme.backgroundSelected, color: theme.text },
                    ]}
                    value={value}
                  />
                )}
              />
              {errors.password ? (
                <ThemedText type="small" style={styles.errorText}>
                  {errors.password.message}
                </ThemedText>
              ) : null}
            </View>

            <View style={styles.bottomActions}>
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
                    Sign in
                  </ThemedText>
                )}
              </Pressable>

              <View style={styles.footer}>
                <ThemedText type="small" themeColor="textSecondary">
                  New here?{" "}
                </ThemedText>
                <Link
                  href={{
                    pathname: "/(auth)/register",
                    params: redirect ? { redirect } : undefined,
                  }}>
                  <ThemedText style={{ color: theme.primary }} type="smallBold">
                    Create an account
                  </ThemedText>
                </Link>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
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
  header: { gap: Spacing.one, marginBottom: Spacing.two, marginTop: Spacing.three },
  field: { gap: Spacing.one },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 4,
    fontSize: 15,
  },
  bottomActions: { marginTop: "auto", gap: Spacing.two, paddingTop: Spacing.three },
  button: {
    borderRadius: 12,
    paddingVertical: Spacing.three,
    alignItems: "center",
    justifyContent: "center",
  },
  errorBanner: {
    backgroundColor: "rgba(220, 38, 38, 0.1)",
    borderRadius: 12,
    padding: Spacing.three,
  },
  errorText: { color: "#DC2626" },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: Spacing.one,
  },
});
