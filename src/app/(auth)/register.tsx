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
import { registerSchema, type RegisterInput } from "@/lib/validation";

export default function RegisterScreen() {
  const theme = useTheme();
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const [formError, setFormError] = useState<string | null>(null);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    defaultValues: { fullName: "", email: "", phone: "", password: "" },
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
          field === "password"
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
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.scrollContent}>
            <View style={styles.header}>
              <ThemedText type="subtitle">Verify your email</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                We sent a verification link to the email address you entered. Open the link in your
                inbox, then come back here to sign in.
              </ThemedText>
            </View>
            <View style={styles.bottomActions}>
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
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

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
              <ThemedText type="subtitle">Create your account</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Use your email address and create a password. We&apos;ll send you a link to verify
                your email.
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
              <ThemedText type="smallBold">Full name</ThemedText>
              <Controller
                control={control}
                name="fullName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    autoComplete="name"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="Ada Lovelace"
                    placeholderTextColor={theme.textSecondary}
                    style={[
                      styles.input,
                      { borderColor: theme.backgroundSelected, color: theme.text },
                    ]}
                    value={value}
                  />
                )}
              />
              {errors.fullName ? (
                <ThemedText type="small" style={styles.errorText}>
                  {errors.fullName.message}
                </ThemedText>
              ) : null}
            </View>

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
              <ThemedText type="smallBold">Nigerian phone (optional)</ThemedText>
              <Controller
                control={control}
                name="phone"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    autoComplete="tel"
                    keyboardType="phone-pad"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="0803 123 4567"
                    placeholderTextColor={theme.textSecondary}
                    style={[
                      styles.input,
                      { borderColor: theme.backgroundSelected, color: theme.text },
                    ]}
                    value={value ?? ""}
                  />
                )}
              />
              {errors.phone ? (
                <ThemedText type="small" style={styles.errorText}>
                  {errors.phone.message}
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
                    autoComplete="new-password"
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="Create a password (min 8 chars)"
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
                    Create account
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
                    Sign in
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
