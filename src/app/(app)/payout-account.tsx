import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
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
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { useProfile, useUpdatePayoutAccount } from "@/hooks/use-mediator";
import { useTheme } from "@/hooks/use-theme";
import { formatErrorMessage } from "@/lib/errors";
import { payoutAccountSchema, type PayoutAccountInput } from "@/lib/validation";

export default function PayoutAccountScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { data: profile } = useProfile();
  const updatePayout = useUpdatePayoutAccount();

  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<PayoutAccountInput>({
    defaultValues: {
      bankName: profile?.payout_bank_name ?? "",
      accountNumber: profile?.payout_account_number ?? "",
      accountName: profile?.payout_account_name ?? "",
    },
  });

  useEffect(() => {
    if (!profile) return;
    reset({
      bankName: profile.payout_bank_name ?? "",
      accountNumber: profile.payout_account_number ?? "",
      accountName: profile.payout_account_name ?? "",
    });
  }, [profile, reset]);

  const onSubmit = async (rawValues: PayoutAccountInput) => {
    if (updatePayout.isPending) return;
    setFormError(null);

    const parsed = payoutAccountSchema.safeParse(rawValues);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === "bankName" || field === "accountNumber" || field === "accountName") {
          setError(field, { message: issue.message });
        }
      }
      return;
    }

    try {
      await updatePayout.mutateAsync(parsed.data);
      router.back();
    } catch (err) {
      setFormError(formatErrorMessage(err, "Failed to save payout account"));
    }
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.flex}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Pressable onPress={() => router.back()}>
              <ThemedText type="smallBold">‹ Back</ThemedText>
            </Pressable>

            <ThemedText type="subtitle">Where should we pay you?</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Money from your sales goes to this account.
            </ThemedText>

            {formError ? (
              <Card style={styles.errorCard}>
                <ThemedText style={styles.errorText} type="small">
                  {formError}
                </ThemedText>
              </Card>
            ) : null}

            <View style={styles.field}>
              <ThemedText type="smallBold">Bank</ThemedText>
              <Controller
                control={control}
                name="bankName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="Choose your bank (e.g. GTBank, Kuda)"
                    placeholderTextColor={theme.textSecondary}
                    style={[
                      styles.input,
                      { borderColor: theme.backgroundSelected, color: theme.text },
                    ]}
                    value={value}
                  />
                )}
              />
              {errors.bankName ? (
                <ThemedText style={styles.errorText} type="small">
                  {errors.bankName.message}
                </ThemedText>
              ) : null}
            </View>

            <View style={styles.field}>
              <ThemedText type="smallBold">Account number</ThemedText>
              <Controller
                control={control}
                name="accountNumber"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    keyboardType="number-pad"
                    maxLength={10}
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="10 digits"
                    placeholderTextColor={theme.textSecondary}
                    style={[
                      styles.input,
                      { borderColor: theme.backgroundSelected, color: theme.text },
                    ]}
                    value={value}
                  />
                )}
              />
              {errors.accountNumber ? (
                <ThemedText style={styles.errorText} type="small">
                  {errors.accountNumber.message}
                </ThemedText>
              ) : null}
            </View>

            <View style={styles.field}>
              <ThemedText type="smallBold">Account name</ThemedText>
              <Controller
                control={control}
                name="accountName"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    onBlur={onBlur}
                    onChangeText={onChange}
                    placeholder="Account holder name"
                    placeholderTextColor={theme.textSecondary}
                    style={[
                      styles.input,
                      { borderColor: theme.backgroundSelected, color: theme.text },
                    ]}
                    value={value}
                  />
                )}
              />
              {errors.accountName ? (
                <ThemedText style={styles.errorText} type="small">
                  {errors.accountName.message}
                </ThemedText>
              ) : null}
            </View>

            <View style={styles.footer}>
              <Button
                isLoading={updatePayout.isPending}
                label="Save account"
                onPress={() => void handleSubmit(onSubmit)()}
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  safeArea: { flex: 1, alignSelf: "center", width: "100%", maxWidth: MaxContentWidth },
  content: { padding: Spacing.four, gap: Spacing.three, flexGrow: 1 },
  field: { gap: Spacing.one },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 4,
    fontSize: 15,
  },
  footer: { marginTop: "auto", paddingTop: Spacing.three },
  errorCard: { borderColor: "#DC2626" },
  errorText: { color: "#DC2626" },
});
