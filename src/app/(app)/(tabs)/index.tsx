import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { DealCard } from "@/components/deals/DealCard";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { useAuth } from "@/hooks/use-auth";
import { useDeals } from "@/hooks/use-deals";
import { useTheme } from "@/hooks/use-theme";
import { formatKoboToNaira } from "@/lib/currency";
import { formatErrorMessage } from "@/lib/errors";
import type { DealStatus } from "@/types/deals";

type DealFilter = "ALL" | "NEEDS_YOU" | "CLOSED";

const LOCKED_STATUSES = new Set<DealStatus>(["FUNDED", "PROOF_SUBMITTED", "DISPUTED"]);
const NEEDS_YOU_STATUSES = new Set<DealStatus>([
  "PENDING_SELLER_ACCEPTANCE",
  "PENDING_PAYMENT",
  "FUNDED",
  "PROOF_SUBMITTED",
  "DISPUTED",
]);
const CLOSED_STATUSES = new Set<DealStatus>(["RELEASED", "REFUNDED", "CANCELLED", "EXPIRED"]);

export default function HomeScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { user } = useAuth();
  const { data: deals = [], isLoading, isRefetching, error, refetch } = useDeals();
  const [filter, setFilter] = useState<DealFilter>("ALL");

  const { lockedKobo, lockedCount, earnedKobo, filteredDeals } = useMemo(() => {
    let totalLocked = 0;
    let lockedDeals = 0;
    let totalEarned = 0;

    for (const deal of deals) {
      if (LOCKED_STATUSES.has(deal.status)) {
        totalLocked += deal.amount_kobo;
        lockedDeals += 1;
      }
      if (deal.seller_id === user?.id && deal.status === "RELEASED") {
        totalEarned += deal.amount_kobo;
      }
    }

    const filtered = deals.filter((deal) => {
      if (filter === "NEEDS_YOU") return NEEDS_YOU_STATUSES.has(deal.status);
      if (filter === "CLOSED") return CLOSED_STATUSES.has(deal.status);
      return true;
    });

    return {
      lockedKobo: totalLocked,
      lockedCount: lockedDeals,
      earnedKobo: totalEarned,
      filteredDeals: filtered,
    };
  }, [deals, filter, user?.id]);

  const handleOpenDeal = (dealId: string) => {
    router.push({ pathname: "/(app)/deals/[id]", params: { id: dealId } });
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <FlatList
          contentContainerStyle={styles.listContent}
          data={filteredDeals}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={
            <View style={styles.header}>
              <View style={styles.titleRow}>
                <ThemedText style={[styles.brandTitle, { color: theme.primary }]} type="subtitle">
                  SafeDeal
                </ThemedText>
                <Pressable
                  onPress={() => router.push("/(app)/(tabs)/create")}
                  style={[styles.newDealPill, { backgroundColor: theme.primary }]}
                  testID="home-new-deal-btn">
                  <ThemedText style={{ color: theme.primaryText }} type="smallBold">
                    New deal
                  </ThemedText>
                </Pressable>
              </View>

              {deals.length > 0 ? (
                <>
                  <View style={[styles.heroCard, { backgroundColor: theme.primary }]}>
                    <ThemedText style={styles.heroLabel} type="small">
                      Held safely by SafeDeal
                    </ThemedText>
                    <ThemedText style={styles.heroAmount} type="subtitle">
                      {formatKoboToNaira(lockedKobo)}
                    </ThemedText>
                    <ThemedText style={styles.heroSubtext} type="small">
                      For {lockedCount} active deal{lockedCount === 1 ? "" : "s"}.
                      {earnedKobo > 0
                        ? ` · Released to you: ${formatKoboToNaira(earnedKobo)}`
                        : " Waiting on delivery confirmation."}
                    </ThemedText>
                  </View>

                  <View style={[styles.tabsRow, { borderBottomColor: theme.backgroundSelected }]}>
                    {(
                      [
                        { key: "ALL", label: "All deals" },
                        { key: "NEEDS_YOU", label: "Needs you" },
                        { key: "CLOSED", label: "Closed" },
                      ] as const
                    ).map((item) => {
                      const isActive = filter === item.key;
                      return (
                        <Pressable
                          key={item.key}
                          onPress={() => setFilter(item.key)}
                          style={[
                            styles.filterTab,
                            isActive && { borderBottomColor: theme.primary, borderBottomWidth: 2 },
                          ]}>
                          <ThemedText
                            style={{ color: isActive ? theme.text : theme.textSecondary }}
                            type={isActive ? "smallBold" : "small"}>
                            {item.label}
                          </ThemedText>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}

              {error ? (
                <Card style={styles.errorCard}>
                  <ThemedText type="small" style={styles.errorText}>
                    {formatErrorMessage(error, "Could not load your deals.")}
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
            ) : deals.length === 0 ? (
              <View style={styles.zeroDeals}>
                <ThemedText type="subtitle">No deals yet</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  Start a deal and send the seller an invite. Your money stays with SafeDeal until
                  delivery.
                </ThemedText>
                <Button
                  label="Start your first deal"
                  onPress={() => router.push("/(app)/(tabs)/create")}
                />
              </View>
            ) : (
              <View style={styles.emptyState}>
                <ThemedText type="small" themeColor="textSecondary">
                  No deals in this view. Pull down to refresh.
                </ThemedText>
              </View>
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
            <DealCard currentUserId={user?.id} deal={item} onPress={handleOpenDeal} />
          )}
        />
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
  listContent: {
    padding: Spacing.four,
    flexGrow: 1,
  },
  header: {
    gap: Spacing.three,
    marginBottom: Spacing.one,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: "700",
  },
  newDealPill: {
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one + 4,
  },
  heroCard: {
    borderRadius: 16,
    padding: Spacing.three + 4,
    gap: Spacing.one,
  },
  heroLabel: {
    color: "rgba(255,255,255,0.8)",
  },
  heroAmount: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "700",
  },
  heroSubtext: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 13,
  },
  tabsRow: {
    flexDirection: "row",
    gap: Spacing.four,
    borderBottomWidth: 1,
  },
  filterTab: {
    paddingVertical: Spacing.two,
  },
  zeroDeals: {
    flex: 1,
    justifyContent: "center",
    gap: Spacing.three,
    paddingVertical: Spacing.six,
  },
  emptyState: {
    paddingVertical: Spacing.five,
    alignItems: "center",
  },
  errorCard: {
    borderColor: "#DC2626",
  },
  errorText: {
    color: "#DC2626",
  },
});
