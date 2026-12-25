import { Pressable, StyleSheet, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { formatKoboToNaira } from "@/lib/currency";
import type { Deal, DealStatus } from "@/types/deals";

export interface DealCardProps {
  deal: Deal;
  currentUserId: string | undefined;
  onPress: (dealId: string) => void;
}

function getStatusDisplay(
  status: DealStatus,
  isBuyer: boolean,
  theme: ReturnType<typeof useTheme>
): { text: string; dotColor: string } {
  switch (status) {
    case "DRAFT":
      return { text: "Draft — not sent yet", dotColor: theme.textSecondary };
    case "PENDING_SELLER_ACCEPTANCE":
      return {
        text: isBuyer ? "Waiting for seller to accept" : "Waiting for your acceptance",
        dotColor: theme.warning,
      };
    case "PENDING_PAYMENT":
      return {
        text: isBuyer ? "Waiting for your payment" : "Waiting for buyer to pay",
        dotColor: theme.warning,
      };
    case "FUNDED":
      return {
        text: isBuyer ? "Waiting for seller's delivery proof" : "Send the item, then upload proof",
        dotColor: theme.warning,
      };
    case "PROOF_SUBMITTED":
      return {
        text: isBuyer ? "Proof uploaded — review and release" : "Proof sent — waiting for buyer",
        dotColor: theme.primary,
      };
    case "RELEASED":
      return {
        text: isBuyer ? "Money released to seller" : "Money released to you",
        dotColor: theme.success,
      };
    case "DISPUTED":
      return { text: "Problem reported — under review", dotColor: theme.danger };
    case "REFUND_PENDING":
      return { text: "Refund in progress", dotColor: theme.warning };
    case "REFUNDED":
      return { text: "Money refunded", dotColor: theme.success };
    case "EXPIRED":
      return { text: "Deal expired", dotColor: theme.textSecondary };
    case "CANCELLED":
      return { text: "Deal cancelled", dotColor: theme.textSecondary };
  }
}

export function DealCard({ deal, currentUserId, onPress }: DealCardProps) {
  const theme = useTheme();
  const isBuyer = deal.buyer_id === currentUserId;
  const { text: statusText, dotColor } = getStatusDisplay(deal.status, isBuyer, theme);
  const counterpartyLine = isBuyer
    ? `You're buying from ${deal.seller_contact}`
    : "You're selling on this deal";

  return (
    <Pressable
      onPress={() => onPress(deal.id)}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: theme.backgroundSelected, opacity: pressed ? 0.72 : 1 },
      ]}>
      <View style={styles.topRow}>
        <ThemedText numberOfLines={1} style={styles.title} type="smallBold">
          {deal.title}
        </ThemedText>
        <ThemedText type="smallBold">{formatKoboToNaira(deal.amount_kobo)}</ThemedText>
      </View>

      <View style={styles.statusRow}>
        <View style={[styles.dot, { backgroundColor: dotColor }]} />
        <ThemedText numberOfLines={1} style={styles.statusText} type="small">
          {statusText}
        </ThemedText>
      </View>

      <ThemedText numberOfLines={1} style={styles.meta} type="small" themeColor="textSecondary">
        {counterpartyLine}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: Spacing.three,
    borderBottomWidth: 1,
    gap: Spacing.half + 2,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.two,
  },
  title: { flex: 1 },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.one + 2,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  meta: {
    fontSize: 12,
    lineHeight: 16,
  },
});
