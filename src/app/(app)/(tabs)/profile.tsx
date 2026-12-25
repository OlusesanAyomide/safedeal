import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-mediator";
import { useTheme } from "@/hooks/use-theme";
import { formatErrorMessage } from "@/lib/errors";

export default function ProfileScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { user, signOut } = useAuth();
  const { data: profile } = useProfile();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setError(null);
    setIsSigningOut(true);
    try {
      await signOut();
    } catch (err) {
      setError(formatErrorMessage(err, "Failed to log out"));
    } finally {
      setIsSigningOut(false);
    }
  };

  const payoutSubtitle = profile?.payout_bank_name
    ? `${profile.payout_bank_name} · ${profile.payout_account_number}`
    : "Where your sales money goes";

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="subtitle">Profile</ThemedText>

          <View style={[styles.menuRow, { borderBottomColor: theme.backgroundSelected }]}>
            <ThemedText type="smallBold">Phone and email</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {profile?.full_name ?? "SafeDeal User"} · {user?.email ?? "No email"}
              {profile?.phone ? ` · ${profile.phone}` : ""}
            </ThemedText>
          </View>

          <Pressable
            onPress={() => router.push("/(app)/payout-account")}
            style={({ pressed }) => [
              styles.menuRow,
              { borderBottomColor: theme.backgroundSelected, opacity: pressed ? 0.72 : 1 },
            ]}>
            <ThemedText type="smallBold">Payout account</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {payoutSubtitle}
            </ThemedText>
          </Pressable>

          {profile?.role === "MEDIATOR" ? (
            <Pressable
              onPress={() => router.push("/(app)/mediator")}
              style={({ pressed }) => [
                styles.menuRow,
                { borderBottomColor: theme.backgroundSelected, opacity: pressed ? 0.72 : 1 },
              ]}>
              <ThemedText style={{ color: theme.primary }} type="smallBold">
                Mediator queue
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Review reported deals and issue resolutions
              </ThemedText>
            </Pressable>
          ) : null}

          <View style={[styles.menuRow, { borderBottomColor: theme.backgroundSelected }]}>
            <ThemedText type="smallBold">Security</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Protected session storage & verified deal links
            </ThemedText>
          </View>

          <Pressable
            onPress={() => router.push("/(app)/(tabs)/activity")}
            style={({ pressed }) => [
              styles.menuRow,
              { borderBottomColor: theme.backgroundSelected, opacity: pressed ? 0.72 : 1 },
            ]}>
            <ThemedText type="smallBold">Help and disputes</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Open a deal to report a problem or view activity
            </ThemedText>
          </Pressable>

          {error ? (
            <ThemedText style={{ color: theme.danger }} type="small">
              {error}
            </ThemedText>
          ) : null}

          <Pressable
            disabled={isSigningOut}
            onPress={() => void handleSignOut()}
            style={styles.logoutRow}>
            <ThemedText style={{ color: theme.danger }} type="smallBold">
              {isSigningOut ? "Logging out..." : "Log out"}
            </ThemedText>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, alignSelf: "center", width: "100%", maxWidth: MaxContentWidth },
  content: { padding: Spacing.four, gap: Spacing.one },
  menuRow: {
    paddingVertical: Spacing.three,
    borderBottomWidth: 1,
    gap: Spacing.half,
  },
  logoutRow: {
    paddingVertical: Spacing.three + 4,
  },
});
