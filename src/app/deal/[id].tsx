import { useQuery } from "@tanstack/react-query";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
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
import { useAuth } from "@/hooks/use-auth";
import { useAcceptDeal } from "@/hooks/use-deal-mutations";
import { useTheme } from "@/hooks/use-theme";
import { formatKoboToNaira } from "@/lib/currency";
import { formatErrorMessage } from "@/lib/errors";
import { supabase } from "@/lib/supabase";
import { loginSchema } from "@/lib/validation";
import type { Deal, InvitePreview } from "@/types/deals";

export default function PublicDealInviteScreen() {
  const { id, token } = useLocalSearchParams<{ id: string; token?: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { user, isLoading: isAuthLoading } = useAuth();
  const acceptDeal = useAcceptDeal();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [acceptedDeal, setAcceptedDeal] = useState<Deal | null>(null);
  const [acceptError, setAcceptError] = useState<string | null>(null);

  const inviteToken = typeof token === "string" ? token : "";

  const {
    data: preview,
    isLoading: isPreviewLoading,
    error: previewError,
  } = useQuery({
    queryKey: ["deal-invite", id ?? "", inviteToken],
    enabled: Boolean(user && id && inviteToken),
    queryFn: async (): Promise<InvitePreview> => {
      if (!id || !inviteToken) {
        throw new Error("Invalid invite link: deal ID or token is missing.");
      }
      const { data, error } = await supabase.rpc("preview_deal_invite", {
        p_deal_id: id,
        p_invite_token: inviteToken,
      });
      if (error) throw error;
      return data as unknown as InvitePreview;
    },
  });

  const handleInlineSignIn = async () => {
    if (isSigningIn) return;
    setAuthError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setAuthError(parsed.error.issues[0]?.message ?? "Invalid credentials");
      return;
    }

    setIsSigningIn(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password,
      });
      if (error) setAuthError(formatErrorMessage(error, "Failed to sign in"));
    } catch (err) {
      setAuthError(formatErrorMessage(err, "Failed to sign in"));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleAccept = async () => {
    if (!id || acceptDeal.isPending) return;
    setAcceptError(null);
    try {
      const deal = await acceptDeal.mutateAsync({
        dealId: id,
        inviteToken: inviteToken || undefined,
      });
      setAcceptedDeal(deal);
    } catch (err) {
      setAcceptError(formatErrorMessage(err, "Failed to accept deal"));
    }
  };

  if (isAuthLoading) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator color={theme.primary} />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ThemedText style={{ color: theme.primary }} type="smallBold">
            SafeDeal
          </ThemedText>

          {!inviteToken ? (
            <Card style={styles.errorCard}>
              <ThemedText type="small" style={styles.errorText}>
                This invite link is missing its security token. Ask the buyer to share the full
                link.
              </ThemedText>
            </Card>
          ) : !user ? (
            <Card>
              <ThemedText type="smallBold">Sign in to view & accept this deal</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Authentication verifies your identity before showing the deal terms.
              </ThemedText>

              {authError ? (
                <ThemedText type="small" style={styles.errorText}>
                  {authError}
                </ThemedText>
              ) : null}

              <TextInput
                autoCapitalize="none"
                keyboardType="email-address"
                onChangeText={setEmail}
                placeholder="Email address"
                placeholderTextColor={theme.textSecondary}
                style={[styles.input, { backgroundColor: theme.background, color: theme.text }]}
                value={email}
              />
              <TextInput
                autoCapitalize="none"
                onChangeText={setPassword}
                placeholder="Password"
                placeholderTextColor={theme.textSecondary}
                secureTextEntry
                style={[styles.input, { backgroundColor: theme.background, color: theme.text }]}
                value={password}
              />
              <Button
                isLoading={isSigningIn}
                label="Sign in & continue"
                onPress={() => void handleInlineSignIn()}
              />
              <View style={styles.authLinks}>
                <ThemedText type="small" themeColor="textSecondary">
                  New to SafeDeal?{" "}
                </ThemedText>
                <Link
                  href={{
                    pathname: "/(auth)/register",
                    params: id
                      ? { redirect: `/deal/${id}?token=${encodeURIComponent(inviteToken)}` }
                      : undefined,
                  }}>
                  <ThemedText type="linkPrimary">Create an account</ThemedText>
                </Link>
              </View>
            </Card>
          ) : acceptedDeal ? (
            <View style={styles.section}>
              <ThemedText type="subtitle">Waiting for the buyer to pay</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                You accepted the terms. Don&apos;t send the item yet.
              </ThemedText>
              <Card>
                <ThemedText type="small">
                  We&apos;ll show {formatKoboToNaira(acceptedDeal.amount_kobo)} as funded once
                  payment arrives.
                </ThemedText>
              </Card>
              <Button
                label="Back to home"
                onPress={() => router.replace("/(app)/(tabs)")}
                variant="outline"
              />
              {Platform.OS === "web" ? (
                <Card>
                  <ThemedText type="smallBold">Get the SafeDeal Mobile App</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    Install SafeDeal on iOS or Android for camera proof uploads and full deal
                    history.
                  </ThemedText>
                </Card>
              ) : null}
            </View>
          ) : isPreviewLoading ? (
            <View style={styles.centered}>
              <ActivityIndicator color={theme.primary} />
            </View>
          ) : previewError || !preview ? (
            <Card style={styles.errorCard}>
              <ThemedText type="small" style={styles.errorText}>
                {previewError
                  ? formatErrorMessage(
                      previewError,
                      "Unable to load deal invite. It may have expired or already been accepted."
                    )
                  : "Unable to load deal invite. It may have expired or already been accepted."}
              </ThemedText>
            </Card>
          ) : (
            <View style={styles.section}>
              <ThemedText type="subtitle">
                {preview.buyer_name} wants to buy from you
              </ThemedText>

              <Card>
                <ThemedText type="smallBold">{preview.title}</ThemedText>
                <ThemedText style={styles.amountHero} type="subtitle">
                  {formatKoboToNaira(preview.amount_kobo)}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {preview.delivery_terms}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  Payment due by {new Date(preview.confirmation_deadline).toLocaleDateString()}.
                  After that, the deal expires.
                </ThemedText>
              </Card>

              <View style={styles.protectionList}>
                <ThemedText type="smallBold">How your money is protected</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  1. You accept the terms.
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  2. {preview.buyer_name} pays SafeDeal, not you. Send the item once the deal shows
                  as funded.
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  3. You upload proof of delivery, and the money is released to you after
                  confirmation.
                </ThemedText>
              </View>

              {acceptError ? (
                <ThemedText type="small" style={styles.errorText}>
                  {acceptError}
                </ThemedText>
              ) : null}

              <Button
                isLoading={acceptDeal.isPending}
                label="Accept deal terms"
                onPress={() => void handleAccept()}
              />
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: Spacing.four },
  safeArea: { flex: 1, alignSelf: "center", width: "100%", maxWidth: MaxContentWidth },
  content: { padding: Spacing.four, gap: Spacing.three, flexGrow: 1 },
  section: { gap: Spacing.three, flex: 1 },
  amountHero: { fontSize: 28, fontWeight: "700" },
  protectionList: { gap: Spacing.two, marginTop: Spacing.one },
  input: {
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 4,
    fontSize: 16,
  },
  authLinks: { flexDirection: "row", justifyContent: "center", alignItems: "center" },
  errorCard: { borderColor: "#DC2626" },
  errorText: { color: "#DC2626" },
});
