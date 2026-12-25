import { Modal, Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/Button";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatKoboToNaira } from "@/lib/currency";

export interface ConfirmReleaseModalProps {
  visible: boolean;
  amountKobo: number;
  hasProof: boolean;
  isLoading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmReleaseModal({
  visible,
  amountKobo,
  hasProof,
  isLoading,
  onConfirm,
  onCancel,
}: ConfirmReleaseModalProps) {
  const theme = useTheme();
  const formatted = formatKoboToNaira(amountKobo);

  return (
    <Modal animationType="fade" onRequestClose={onCancel} transparent visible={visible}>
      <Pressable onPress={isLoading ? undefined : onCancel} style={styles.backdrop}>
        <Pressable onPress={() => {}} style={[styles.sheet, { backgroundColor: theme.background }]}>
          <ThemedText style={styles.title} type="subtitle">
            Release {formatted} to the seller?
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {hasProof
              ? "Only do this if you have the item and have checked it. You can't undo it."
              : "The seller hasn't uploaded delivery proof yet. Only release if you already have the item. You can't undo it."}
          </ThemedText>
          <View style={styles.actions}>
            <Button
              isLoading={isLoading}
              label={`Yes, release ${formatted}`}
              onPress={onConfirm}
            />
            <Button
              disabled={isLoading}
              label="Keep it held"
              onPress={onCancel}
              variant="outline"
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: Spacing.four,
    paddingBottom: Spacing.five,
    gap: Spacing.two,
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
  },
  actions: {
    marginTop: Spacing.two,
    gap: Spacing.two,
  },
});
