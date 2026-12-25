import { useLocalSearchParams, useRouter } from "expo-router";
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
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { useRaiseDispute } from "@/hooks/use-deal-mutations";
import { useDealDispute } from "@/hooks/use-deals";
import { useTheme } from "@/hooks/use-theme";
import { formatErrorMessage } from "@/lib/errors";
import { raiseDisputeSchema, type RaiseDisputeInput } from "@/lib/validation";

const REASON_PRESETS = ["Item not received", "Item not as described", "Something else"] as const;

export default function DealDisputeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();

  const { data: dispute, isLoading: isDisputeLoading } = useDealDispute(id);
  const raiseDispute = useRaiseDispute();

  const [selectedPreset, setSelectedPreset] = useState<string>("Item not received");
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RaiseDisputeInput>({
    defaultValues: { reason: "", evidenceNotes: "" },
  });

  const onSubmit = async (rawValues: RaiseDisputeInput) => {
    if (raiseDispute.isPending) return;
    if (!id) {
      setFormError("Deal ID is missing");
      return;
    }

    setFormError(null);
    const combinedReason = rawValues.reason.trim()
      ? `${selectedPreset}: ${rawValues.reason.trim()}`
      : "";

    const parsed = raiseDisputeSchema.safeParse({
      reason: combinedReason,
      evidenceNotes: rawValues.evidenceNotes,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === "reason" || field === "evidenceNotes") {
          setError(field, { message: issue.message });
        }
      }
      return;
    }

    try {
      await raiseDispute.mutateAsync({ dealId: id, ...parsed.data });
      router.back();
    } catch (err) {
      setFormError(formatErrorMessage(err, "Failed to submit report"));
    }
  };

  if (isDisputeLoading) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator color={theme.primary} />
      </ThemedView>
    );
  }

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

            {dispute ? (
              <View style={styles.reviewState}>
                <ThemedText type="subtitle">We&apos;re reviewing your report</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  The money stays held by SafeDeal while the problem is looked into.
                </ThemedText>
                <Card>
                  <ThemedText type="smallBold">Status: {dispute.status}</ThemedText>
                  <ThemedText type="small">{dispute.reason}</ThemedText>
                  {dispute.resolution_notes ? (
                    <ThemedText type="small" themeColor="textSecondary">
                      Resolution: {dispute.resolution_notes}
                    </ThemedText>
                  ) : null}
                </Card>
                <Button label="Back to home" onPress={() => router.replace("/(app)/(tabs)")} />
              </View>
            ) : (
              <View style={styles.form}>
                <ThemedText type="subtitle">Report a problem</ThemedText>

                <View style={styles.field}>
                  <ThemedText type="smallBold">What went wrong?</ThemedText>
                  <View style={styles.presets}>
                    {REASON_PRESETS.map((preset) => {
                      const isSelected = selectedPreset === preset;
                      return (
                        <Pressable
                          key={preset}
                          onPress={() => setSelectedPreset(preset)}
                          style={[
                            styles.presetRow,
                            {
                              backgroundColor: isSelected ? theme.primary : theme.backgroundElement,
                            },
                          ]}>
                          <ThemedText
                            style={{ color: isSelected ? theme.primaryText : theme.text }}
                            type="small">
                            {preset}
                          </ThemedText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.field}>
                  <ThemedText type="smallBold">Tell us what happened</ThemedText>
                  <Controller
                    control={control}
                    name="reason"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        multiline
                        numberOfLines={4}
                        onBlur={onBlur}
                        onChangeText={onChange}
                        placeholder="Describe the problem"
                        placeholderTextColor={theme.textSecondary}
                        style={[
                          styles.input,
                          styles.multiline,
                          { backgroundColor: theme.backgroundElement, color: theme.text },
                        ]}
                        value={value}
                      />
                    )}
                  />
                  {errors.reason ? (
                    <ThemedText type="small" style={styles.errorText}>
                      {errors.reason.message}
                    </ThemedText>
                  ) : null}
                </View>

                <View style={styles.field}>
                  <ThemedText type="smallBold">Additional details (optional)</ThemedText>
                  <Controller
                    control={control}
                    name="evidenceNotes"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        multiline
                        numberOfLines={2}
                        onBlur={onBlur}
                        onChangeText={onChange}
                        placeholder="Tracking reference or delivery notes"
                        placeholderTextColor={theme.textSecondary}
                        style={[
                          styles.input,
                          { backgroundColor: theme.backgroundElement, color: theme.text },
                        ]}
                        value={value ?? ""}
                      />
                    )}
                  />
                </View>

                <Button
                  isLoading={raiseDispute.isPending}
                  label="Send report"
                  onPress={() => void handleSubmit(onSubmit)()}
                />
                <Button label="Cancel" onPress={() => router.back()} variant="outline" />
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
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1 },
  safeArea: { flex: 1, alignSelf: "center", width: "100%", maxWidth: MaxContentWidth },
  content: { padding: Spacing.four, gap: Spacing.three, flexGrow: 1 },
  form: { gap: Spacing.three },
  reviewState: { flex: 1, gap: Spacing.three, justifyContent: "center" },
  field: { gap: Spacing.one },
  presets: { gap: Spacing.two },
  presetRow: { borderRadius: 12, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two + 4 },
  input: {
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 4,
    fontSize: 15,
  },
  multiline: { minHeight: 96, textAlignVertical: "top" },
  errorCard: { borderColor: "#DC2626" },
  errorText: { color: "#DC2626" },
});
