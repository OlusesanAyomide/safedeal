import { useRouter } from "expo-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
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
import { useCreateAndSubmitDeal } from "@/hooks/use-deal-mutations";
import { useTheme } from "@/hooks/use-theme";
import { formatKoboToNaira } from "@/lib/currency";
import { formatErrorMessage } from "@/lib/errors";
import { buildDealInviteUrl } from "@/lib/links";
import { createDealSchema, type CreateDealFormInput } from "@/lib/validation";
import type { SubmitDealResult } from "@/types/deals";

const DEADLINE_PRESETS = [
  { label: "24h", days: 1 },
  { label: "3 days", days: 3 },
  { label: "7 days", days: 7 },
  { label: "14 days", days: 14 },
] as const;

function futureIsoFromDays(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

export default function CreateDealScreen() {
  const router = useRouter();
  const theme = useTheme();
  const createDeal = useCreateAndSubmitDeal();
  const [selectedDays, setSelectedDays] = useState<number>(3);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<SubmitDealResult | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors },
  } = useForm<CreateDealFormInput>({
    defaultValues: {
      title: "",
      description: "",
      amountKobo: "",
      sellerContact: "",
      deliveryTerms: "",
      confirmationDeadlineIso: futureIsoFromDays(3),
    },
  });

  const handleSelectDeadline = (days: number) => {
    setSelectedDays(days);
    setValue("confirmationDeadlineIso", futureIsoFromDays(days), { shouldValidate: true });
  };

  const onSubmit = async (rawValues: CreateDealFormInput) => {
    if (createDeal.isPending) return;
    setFormError(null);
    const parsed = createDealSchema.safeParse({
      ...rawValues,
      confirmationDeadlineIso: futureIsoFromDays(selectedDays),
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (
          field === "title" ||
          field === "description" ||
          field === "amountKobo" ||
          field === "sellerContact" ||
          field === "deliveryTerms" ||
          field === "confirmationDeadlineIso"
        ) {
          setError(field, { message: issue.message });
        }
      }
      return;
    }

    try {
      const result = await createDeal.mutateAsync(parsed.data);
      setSubmitted(result);
    } catch (err) {
      setFormError(formatErrorMessage(err, "Failed to create deal"));
    }
  };

  const inviteUrl = submitted
    ? buildDealInviteUrl(submitted.deal.id, submitted.invite_token)
    : "";

  const handleShare = async () => {
    if (!submitted) return;
    try {
      await Share.share({
        message: `You've been invited to a SafeDeal transaction (${submitted.deal.title} — ${formatKoboToNaira(submitted.deal.amount_kobo)}): ${inviteUrl}`,
        url: inviteUrl,
      });
    } catch (err) {
      setFormError(formatErrorMessage(err, "Failed to open share sheet"));
    }
  };

  const handleCopy = async () => {
    if (!inviteUrl) return;
    if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(inviteUrl);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
      return;
    }
    await handleShare();
  };

  const handleCreateAnother = () => {
    setSubmitted(null);
    setFormError(null);
    setIsCopied(false);
    setSelectedDays(3);
    reset({
      title: "",
      description: "",
      amountKobo: "",
      sellerContact: "",
      deliveryTerms: "",
      confirmationDeadlineIso: futureIsoFromDays(3),
    });
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.flex}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {formError ? (
              <Card style={styles.errorCard}>
                <ThemedText type="small" style={styles.errorText}>
                  {formError}
                </ThemedText>
              </Card>
            ) : null}

            {submitted ? (
              <View style={styles.shareState}>
                <ThemedText type="subtitle">Send this to the seller</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  They need to accept the terms before you pay.
                </ThemedText>
                <View style={[styles.linkBox, { backgroundColor: theme.backgroundElement }]}>
                  <ThemedText selectable type="code">
                    {inviteUrl}
                  </ThemedText>
                </View>
                <View style={styles.shareActions}>
                  <Button
                    label="Share link"
                    onPress={() => {
                      void handleShare();
                    }}
                  />
                  <Button
                    label={isCopied ? "Copied!" : "Copy link"}
                    onPress={() => {
                      void handleCopy();
                    }}
                    variant="outline"
                  />
                  <Button label="Done" onPress={handleCreateAnother} variant="ghost" />
                  <Button
                    label="Open deal"
                    onPress={() =>
                      router.push({
                        pathname: "/(app)/deals/[id]",
                        params: { id: submitted.deal.id },
                      })
                    }
                    variant="ghost"
                  />
                </View>
              </View>
            ) : (
              <View style={styles.form}>
                <ThemedText type="subtitle">New deal</ThemedText>

                <View style={styles.field}>
                  <ThemedText type="smallBold">What are you buying?</ThemedText>
                  <Controller
                    control={control}
                    name="title"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        onBlur={onBlur}
                        onChangeText={onChange}
                        placeholder="iPhone 15 Pro 256GB"
                        placeholderTextColor={theme.textSecondary}
                        style={[
                          styles.input,
                          { borderColor: theme.backgroundSelected, color: theme.text },
                        ]}
                        value={value}
                      />
                    )}
                  />
                  {errors.title ? (
                    <ThemedText type="small" style={styles.errorText}>
                      {errors.title.message}
                    </ThemedText>
                  ) : null}
                </View>

                <View style={styles.field}>
                  <ThemedText type="smallBold">Price in naira</ThemedText>
                  <Controller
                    control={control}
                    name="amountKobo"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        keyboardType="decimal-pad"
                        onBlur={onBlur}
                        onChangeText={onChange}
                        placeholder="₦ 25,000 (minimum ₦1,000)"
                        placeholderTextColor={theme.textSecondary}
                        style={[
                          styles.input,
                          { borderColor: theme.backgroundSelected, color: theme.text },
                        ]}
                        value={value}
                      />
                    )}
                  />
                  {errors.amountKobo ? (
                    <ThemedText type="small" style={styles.errorText}>
                      {errors.amountKobo.message}
                    </ThemedText>
                  ) : null}
                </View>

                <View style={styles.field}>
                  <ThemedText type="smallBold">Seller&apos;s phone or email</ThemedText>
                  <Controller
                    control={control}
                    name="sellerContact"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        autoCapitalize="none"
                        onBlur={onBlur}
                        onChangeText={onChange}
                        placeholder="0803 123 4567"
                        placeholderTextColor={theme.textSecondary}
                        style={[
                          styles.input,
                          { borderColor: theme.backgroundSelected, color: theme.text },
                        ]}
                        value={value}
                      />
                    )}
                  />
                  {errors.sellerContact ? (
                    <ThemedText type="small" style={styles.errorText}>
                      {errors.sellerContact.message}
                    </ThemedText>
                  ) : null}
                </View>

                <View style={styles.field}>
                  <ThemedText type="smallBold">Delivery terms</ThemedText>
                  <Controller
                    control={control}
                    name="deliveryTerms"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        multiline
                        numberOfLines={3}
                        onBlur={onBlur}
                        onChangeText={onChange}
                        placeholder="Waybill to Ikeja within 48 hours of funding"
                        placeholderTextColor={theme.textSecondary}
                        style={[
                          styles.input,
                          styles.multiline,
                          { borderColor: theme.backgroundSelected, color: theme.text },
                        ]}
                        value={value}
                      />
                    )}
                  />
                  {errors.deliveryTerms ? (
                    <ThemedText type="small" style={styles.errorText}>
                      {errors.deliveryTerms.message}
                    </ThemedText>
                  ) : null}
                </View>

                <View style={styles.field}>
                  <ThemedText type="smallBold">Payment deadline</ThemedText>
                  <View style={styles.chipsRow}>
                    {DEADLINE_PRESETS.map((preset) => {
                      const isSelected = selectedDays === preset.days;
                      return (
                        <Pressable
                          key={preset.days}
                          onPress={() => handleSelectDeadline(preset.days)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: isSelected
                                ? theme.primary
                                : theme.backgroundElement,
                            },
                          ]}>
                          <ThemedText
                            type="smallBold"
                            style={{ color: isSelected ? theme.primaryText : theme.text }}>
                            {preset.label}
                          </ThemedText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <Button
                  isLoading={createDeal.isPending}
                  label="Create invite link"
                  onPress={() => {
                    void handleSubmit(onSubmit)();
                  }}
                />
              </View>
            )}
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
  form: { gap: Spacing.three },
  field: { gap: Spacing.one },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 4,
    fontSize: 15,
  },
  multiline: { minHeight: 84, textAlignVertical: "top" },
  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.two },
  chip: {
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one + 4,
  },
  shareState: { flex: 1, gap: Spacing.three },
  linkBox: { borderRadius: 12, padding: Spacing.three },
  shareActions: { marginTop: "auto", gap: Spacing.two },
  errorCard: { borderColor: "#DC2626" },
  errorText: { color: "#DC2626" },
});
