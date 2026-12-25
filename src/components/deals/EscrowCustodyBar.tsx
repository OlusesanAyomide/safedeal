import { StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { DealStatus } from "@/types/deals";

export interface EscrowCustodyBarProps {
  status: DealStatus;
  isBuyer: boolean;
}

export function EscrowCustodyBar({ status, isBuyer }: EscrowCustodyBarProps) {
  const theme = useTheme();
  const isHeld = status === "FUNDED" || status === "PROOF_SUBMITTED" || status === "DISPUTED";
  const isReleased = status === "RELEASED";
  const isRefunded = status === "REFUNDED";

  const buyerLabel = isBuyer ? "You" : "Buyer";
  const sellerLabel = isBuyer ? "Seller" : "You";

  const buyerColor = isHeld || isReleased || isRefunded ? theme.primary : theme.backgroundSelected;
  const safedealColor = isHeld ? theme.warning : isReleased ? theme.primary : theme.backgroundSelected;
  const sellerColor = isReleased ? theme.success : theme.backgroundSelected;

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.trackRow}>
        <View style={[styles.dot, { backgroundColor: buyerColor }]} />
        <View style={[styles.line, { backgroundColor: isHeld || isReleased ? theme.primary : theme.backgroundSelected }]} />
        <View style={[styles.centerDot, { backgroundColor: safedealColor }]} />
        <View style={[styles.line, { backgroundColor: isReleased ? theme.success : theme.backgroundSelected }]} />
        <View style={[styles.dot, { backgroundColor: sellerColor }]} />
      </View>

      <View style={styles.labelsRow}>
        <ThemedText
          style={[styles.label, { color: isBuyer ? theme.text : theme.textSecondary }]}
          type="small">
          {buyerLabel}
        </ThemedText>
        <ThemedText
          style={[styles.label, { color: isHeld ? theme.text : theme.textSecondary }]}
          type="smallBold">
          SafeDeal
        </ThemedText>
        <ThemedText
          style={[styles.label, { color: !isBuyer ? theme.text : theme.textSecondary }]}
          type="small">
          {sellerLabel}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    gap: Spacing.two,
  },
  trackRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.two,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  centerDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  line: {
    flex: 1,
    height: 2,
  },
  labelsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
  },
});
