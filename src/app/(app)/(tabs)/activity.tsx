import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { useLedgerEntries } from "@/hooks/use-deals";
import { useTheme } from "@/hooks/use-theme";
import { formatKoboToNaira } from "@/lib/currency";
import { formatErrorMessage } from "@/lib/errors";
import type { LedgerEntry } from "@/types/deals";

const ACCOUNT_TITLES: Record<string, string> = {
  BUYER_PAYSTACK: "You paid into SafeDeal",
  ESCROW_POOL: "Held safely by SafeDeal",
  SELLER_PAYOUT: "You were paid",
  BUYER_REFUND: "Refunded to you",
};

function LedgerRow({
  entry,
  onPressDeal,
}: {
  entry: LedgerEntry;
  onPressDeal: (dealId: string) => void;
}) {
  const theme = useTheme();
  const isPayoutOrRefund = entry.account === "SELLER_PAYOUT" || entry.account === "BUYER_REFUND";
  const title = ACCOUNT_TITLES[entry.account] ?? entry.account;
  const formattedAmount = formatKoboToNaira(entry.amount_kobo);

  return (
    <Pressable
      onPress={() => onPressDeal(entry.deal_id)}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: theme.backgroundSelected, opacity: pressed ? 0.72 : 1 },
      ]}>
      <View style={styles.topRow}>
        <ThemedText style={styles.rowTitle} type="smallBold">
          {title}
        </ThemedText>
        <ThemedText
          style={{ color: isPayoutOrRefund ? theme.success : theme.text }}
          type="smallBold">
          {isPayoutOrRefund ? `+${formattedAmount}` : formattedAmount}
        </ThemedText>
      </View>

      <ThemedText style={styles.meta} type="small" themeColor="textSecondary">
        {entry.description} · {new Date(entry.created_at).toLocaleDateString()}
      </ThemedText>
    </Pressable>
  );
}

export default function ActivityScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { data: entries = [], isLoading, isRefetching, error, refetch } = useLedgerEntries();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <FlatList
          contentContainerStyle={styles.listContent}
          data={entries}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={
            <View style={styles.header}>
              <ThemedText type="subtitle">Activity</ThemedText>

              {error ? (
                <Card style={styles.errorCard}>
                  <ThemedText type="small" style={styles.errorText}>
                    {formatErrorMessage(error, "Could not load your activity.")}
                  </ThemedText>
                  <Button
                    label="Try again"
                    onPress={() => {
                      void refetch();
                    }}
                    variant="secondary"
                  />
                </Card>
              ) : null}
            </View>
          }
          ListEmptyComponent={
            isLoading ? (
              <View style={styles.emptyState}>
                <ActivityIndicator color={theme.primary} />
              </View>
            ) : (
              <Card>
                <ThemedText type="smallBold">No activity yet</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  Payments, releases, and refunds will show up here once a deal is funded.
                </ThemedText>
              </Card>
            )
          }
          refreshControl={
            <RefreshControl
              onRefresh={() => {
                void refetch();
              }}
              refreshing={isRefetching}
            />
          }
          renderItem={({ item }) => (
            <LedgerRow
              entry={item}
              onPressDeal={(dealId) =>
                router.push({ pathname: "/(app)/deals/[id]", params: { id: dealId } })
              }
            />
          )}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, alignSelf: "center", width: "100%", maxWidth: MaxContentWidth },
  listContent: { padding: Spacing.four },
  header: { gap: Spacing.two, marginBottom: Spacing.two },
  row: {
    paddingVertical: Spacing.three,
    borderBottomWidth: 1,
    gap: Spacing.half,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.two,
  },
  rowTitle: { flex: 1 },
  meta: { fontSize: 12, lineHeight: 16 },
  emptyState: { paddingVertical: Spacing.five, alignItems: "center" },
  errorCard: { borderColor: "#DC2626", marginTop: Spacing.two },
  errorText: { color: "#DC2626" },
});
