import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ConfirmReleaseModal } from "@/components/deals/ConfirmReleaseModal";
import { EscrowCustodyBar } from "@/components/deals/EscrowCustodyBar";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { useAuth } from "@/hooks/use-auth";
import {
  useCancelDeal,
  useInitializePaystackCheckout,
  useRegenerateDealInvite,
  useReleaseDeal,
} from "@/hooks/use-deal-mutations";
import { useDeal, useDealDispute, useDealProofs } from "@/hooks/use-deals";
import { useProfile } from "@/hooks/use-mediator";
import { useTheme } from "@/hooks/use-theme";
import { formatKoboToNaira } from "@/lib/currency";
import { formatErrorMessage } from "@/lib/errors";
import { buildDealInviteUrl } from "@/lib/links";
import { supabase } from "@/lib/supabase";

function confirmCancel(onConfirm: () => void) {
  const title = "Cancel Deal";
  const message = "Are you sure you want to cancel this deal?";
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: "Keep Deal", style: "cancel" },
    { text: "Cancel Deal", style: "destructive", onPress: onConfirm },
  ]);
}

export default function DealDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { user } = useAuth();
  const { data: profile } = useProfile();

  const { data: deal, isLoading, isRefetching, error, refetch } = useDeal(id);
  const { data: proofs = [] } = useDealProofs(id);
  const { data: dispute } = useDealDispute(id);

  const releaseDeal = useReleaseDeal();
  const cancelDeal = useCancelDeal();
  const initPaystack = useInitializePaystackCheckout();
  const regenerateInvite = useRegenerateDealInvite();

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isReleaseModalOpen, setIsReleaseModalOpen] = useState(false);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let isMounted = true;
    async function loadSignedUrls() {
      if (proofs.length === 0) return;
      const entries: [string, string][] = [];
      for (const proof of proofs) {
        const { data, error: signError } = await supabase.storage
          .from("delivery-proofs")
          .createSignedUrl(proof.storage_path, 3600);
        if (signError) {
          if (isMounted) {
            setActionError((prev) => prev ?? "Unable to load one or more delivery proof photos.");
          }
          continue;
        }
        if (data?.signedUrl) entries.push([proof.id, data.signedUrl]);
      }
      if (isMounted && entries.length > 0) setSignedUrls(Object.fromEntries(entries));
    }
    void loadSignedUrls();
    return () => {
      isMounted = false;
    };
  }, [proofs]);

  const handleConfirmRelease = () => {
    if (!deal || releaseDeal.isPending) return;
    setActionError(null);
    setActionSuccess(null);
    void releaseDeal
      .mutateAsync(deal.id)
      .then(() => {
        setIsReleaseModalOpen(false);
      })
      .catch((err) => {
        setIsReleaseModalOpen(false);
        setActionError(formatErrorMessage(err, "Failed to release funds"));
      });
  };

  const handleCancel = () => {
    if (!deal || cancelDeal.isPending) return;
    confirmCancel(() => {
      setActionError(null);
      setActionSuccess(null);
      void cancelDeal
        .mutateAsync(deal.id)
        .then(() => setActionSuccess("Deal cancelled."))
        .catch((err) => setActionError(formatErrorMessage(err, "Failed to cancel deal")));
    });
  };

  const handlePaystackCheckout = async () => {
    if (!deal || initPaystack.isPending) return;
    setActionError(null);
    try {
      const callbackUrl = Linking.createURL(`/deals/${deal.id}`);
      const { authorization_url } = await initPaystack.mutateAsync({ dealId: deal.id, callbackUrl });
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.location.assign(authorization_url);
        return;
      }
      await WebBrowser.openAuthSessionAsync(authorization_url, callbackUrl);
      await refetch();
    } catch (err) {
      setActionError(formatErrorMessage(err, "Failed to start Paystack checkout"));
    }
  };

  const handleGenerateInvite = async () => {
    if (!deal || regenerateInvite.isPending) return;
    setActionError(null);
    setIsCopied(false);
    try {
      const result = await regenerateInvite.mutateAsync(deal.id);
      setInviteUrl(buildDealInviteUrl(result.dealId, result.inviteToken));
      setActionSuccess("New one-time invite link generated.");
    } catch (err) {
      setActionError(formatErrorMessage(err, "Failed to generate invite link"));
    }
  };

  const handleShareInvite = async () => {
    if (!deal || !inviteUrl) return;
    try {
      await Share.share({
        message: `You've been invited to a SafeDeal transaction (${deal.title} — ${formatKoboToNaira(deal.amount_kobo)}): ${inviteUrl}`,
        url: inviteUrl,
      });
    } catch (err) {
      setActionError(formatErrorMessage(err, "Failed to open share sheet"));
    }
  };

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(inviteUrl);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
      return;
    }
    await handleShareInvite();
  };

  if (isLoading) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator color={theme.primary} />
      </ThemedView>
    );
  }

  if (error || !deal) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.content}>
            <Card style={styles.errorCard}>
              <ThemedText type="small" style={styles.errorText}>
                {formatErrorMessage(error, "Deal not found")}
              </ThemedText>
              <Button label="Back to home" onPress={() => router.replace("/(app)/(tabs)")} variant="outline" />
            </Card>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  const isBuyer = deal.buyer_id === user?.id;
  const isSeller = deal.seller_id === user?.id;
  const amountText = formatKoboToNaira(deal.amount_kobo);
  const deadlineText = new Date(deal.confirmation_deadline).toLocaleDateString();

  if (deal.status === "RELEASED") {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.terminalScreen}>
            <View style={[styles.checkCircle, { backgroundColor: theme.success }]}>
              <Ionicons color="#FFFFFF" name="checkmark" size={34} />
            </View>
            <ThemedText style={styles.terminalTitle} type="subtitle">
              {amountText} released
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {isSeller
                ? profile?.payout_bank_name
                  ? `Money is credited to your payout ledger (${profile.payout_bank_name} · ${profile.payout_account_number}).`
                  : "The money is credited to you. Add a payout account in Profile to save where your sales money goes."
                : "The money is on its way to the seller. This deal is closed."}
            </ThemedText>
            <View style={styles.terminalFooter}>
              <Button label="Back to home" onPress={() => router.replace("/(app)/(tabs)")} />
            </View>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  if (deal.status === "EXPIRED") {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.terminalScreen}>
            <ThemedText style={styles.terminalTitle} type="subtitle">
              This deal expired
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Payment wasn&apos;t completed by the deadline. Don&apos;t send the item. To go ahead,
              start a new deal.
            </ThemedText>
            <View style={styles.terminalFooter}>
              <Button label="Back to home" onPress={() => router.replace("/(app)/(tabs)")} />
            </View>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  if (deal.status === "DISPUTED") {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.terminalScreen}>
            <ThemedText style={styles.terminalTitle} type="subtitle">
              We&apos;re reviewing your report
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              The money stays held by SafeDeal while the problem is looked into.
            </ThemedText>
            {dispute ? (
              <Card>
                <ThemedText type="smallBold">Reported issue</ThemedText>
                <ThemedText type="small">{dispute.reason}</ThemedText>
              </Card>
            ) : null}
            <View style={styles.terminalFooter}>
              <Button label="Back to home" onPress={() => router.replace("/(app)/(tabs)")} />
            </View>
          </View>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl onRefresh={() => void refetch()} refreshing={isRefetching} />
          }>
          <Pressable onPress={() => router.back()} style={styles.backRow}>
            <Ionicons color={theme.text} name="chevron-back" size={20} />
            <ThemedText numberOfLines={1} type="smallBold">
              {deal.title}
            </ThemedText>
          </Pressable>

          <ThemedText style={styles.amountHero} type="title">
            {amountText}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {deal.status === "FUNDED" || deal.status === "PROOF_SUBMITTED"
              ? isBuyer
                ? "Held by SafeDeal"
                : "Paid by the buyer and held by SafeDeal"
              : deal.status === "PENDING_PAYMENT"
                ? `Pay by ${deadlineText}, or this deal expires.`
                : "Waiting for seller acceptance"}
          </ThemedText>

          <EscrowCustodyBar isBuyer={isBuyer} status={deal.status} />

          {actionSuccess ? (
            <Card style={styles.successCard}>
              <ThemedText style={styles.successText} type="small">
                {actionSuccess}
              </ThemedText>
            </Card>
          ) : null}
          {actionError ? (
            <Card style={styles.errorCard}>
              <ThemedText style={styles.errorText} type="small">
                {actionError}
              </ThemedText>
            </Card>
          ) : null}

          {isBuyer && deal.status === "PENDING_SELLER_ACCEPTANCE" ? (
            <Card>
              <ThemedText type="smallBold">Send this to the seller</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                They need to accept the terms before you pay.
              </ThemedText>
              {inviteUrl ? (
                <>
                  <ThemedText selectable type="code">
                    {inviteUrl}
                  </ThemedText>
                  <Button label="Share link" onPress={() => void handleShareInvite()} />
                  <Button
                    label={isCopied ? "Copied!" : "Copy link"}
                    onPress={() => void handleCopyInvite()}
                    variant="outline"
                  />
                </>
              ) : null}
              <Button
                isLoading={regenerateInvite.isPending}
                label={inviteUrl ? "Generate another link" : "Generate invite link"}
                onPress={() => void handleGenerateInvite()}
                variant={inviteUrl ? "ghost" : "primary"}
              />
            </Card>
          ) : null}

          {isBuyer && deal.status === "PENDING_PAYMENT" ? (
            <View style={styles.section}>
              <ThemedText type="small" themeColor="textSecondary">
                SafeDeal holds your money. The seller doesn&apos;t receive it yet.
              </ThemedText>
              <Button
                isLoading={initPaystack.isPending}
                label="Pay with Paystack"
                onPress={() => void handlePaystackCheckout()}
              />
            </View>
          ) : null}

          {isSeller && deal.status === "PENDING_PAYMENT" ? (
            <View style={styles.section}>
              <ThemedText type="subtitle">Waiting for the buyer to pay</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                You accepted the terms. Don&apos;t send the item yet.
              </ThemedText>
              <Card>
                <ThemedText type="small">
                  We&apos;ll show it as funded once payment arrives.
                </ThemedText>
              </Card>
            </View>
          ) : null}

          {isBuyer && deal.status === "FUNDED" ? (
            <View style={styles.section}>
              <ThemedText style={styles.sectionTitle} type="smallBold">
                Waiting for the seller&apos;s delivery proof
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Delivery terms: {deal.delivery_terms}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Seller: {deal.seller_contact}
              </ThemedText>
              <View style={styles.actions}>
                <Button
                  label="Check for proof"
                  onPress={() => {
                    setActionError(null);
                    setActionSuccess("Checking for proof. Your money stays safely held.");
                    void refetch();
                  }}
                />
                <Button
                  label="I have the item, release money"
                  onPress={() => setIsReleaseModalOpen(true)}
                  variant="outline"
                />
              </View>
            </View>
          ) : null}

          {isSeller && deal.status === "FUNDED" ? (
            <View style={styles.section}>
              <ThemedText style={styles.sectionTitle} type="smallBold">
                Send the item, then upload proof
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Delivery terms: {deal.delivery_terms}
              </ThemedText>
              <Button
                label="Upload delivery proof"
                onPress={() =>
                  router.push({ pathname: "/(app)/deals/[id]/proof", params: { id: deal.id } })
                }
              />
            </View>
          ) : null}

          {isBuyer && deal.status === "PROOF_SUBMITTED" ? (
            <View style={styles.section}>
              <ThemedText style={styles.sectionTitle} type="smallBold">
                Check the delivery proof
              </ThemedText>
              {proofs.map((proof) => (
                <View key={proof.id} style={styles.proofBlock}>
                  {signedUrls[proof.id] ? (
                    <Image
                      contentFit="cover"
                      source={{ uri: signedUrls[proof.id] }}
                      style={styles.proofImage}
                    />
                  ) : null}
                  {proof.tracking_info ? (
                    <ThemedText type="small">Tracking number: {proof.tracking_info}</ThemedText>
                  ) : null}
                  {proof.notes ? (
                    <ThemedText type="small" themeColor="textSecondary">
                      Seller&apos;s note: {proof.notes}
                    </ThemedText>
                  ) : null}
                </View>
              ))}
              <Button label="Release money" onPress={() => setIsReleaseModalOpen(true)} />
            </View>
          ) : null}

          {isSeller && deal.status === "PROOF_SUBMITTED" ? (
            <View style={styles.section}>
              <ThemedText style={styles.sectionTitle} type="smallBold">
                Proof sent to the buyer
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                The money stays held by SafeDeal while the buyer checks it.
              </ThemedText>
              <Button label="Back to home" onPress={() => router.replace("/(app)/(tabs)")} />
            </View>
          ) : null}

          {(isBuyer || isSeller) &&
          (deal.status === "FUNDED" || deal.status === "PROOF_SUBMITTED") ? (
            <Button
              label="Report a problem"
              onPress={() =>
                router.push({ pathname: "/(app)/deals/[id]/dispute", params: { id: deal.id } })
              }
              variant="dangerText"
            />
          ) : null}

          {(isBuyer && (deal.status === "DRAFT" || deal.status === "PENDING_SELLER_ACCEPTANCE")) ||
          (isSeller && deal.status === "PENDING_SELLER_ACCEPTANCE") ? (
            <Button
              isLoading={cancelDeal.isPending}
              label="Cancel deal"
              onPress={handleCancel}
              variant="dangerText"
            />
          ) : null}
        </ScrollView>

        <ConfirmReleaseModal
          amountKobo={deal.amount_kobo}
          hasProof={deal.status === "PROOF_SUBMITTED"}
          isLoading={releaseDeal.isPending}
          onCancel={() => setIsReleaseModalOpen(false)}
          onConfirm={handleConfirmRelease}
          visible={isReleaseModalOpen}
        />
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  safeArea: { flex: 1, alignSelf: "center", width: "100%", maxWidth: MaxContentWidth },
  content: { padding: Spacing.four, gap: Spacing.three, flexGrow: 1 },
  backRow: { flexDirection: "row", alignItems: "center", gap: Spacing.one },
  amountHero: { fontSize: 36, lineHeight: 42, fontWeight: "700" },
  section: { gap: Spacing.two, marginTop: Spacing.one },
  sectionTitle: { fontSize: 18, lineHeight: 24 },
  actions: { gap: Spacing.two, marginTop: Spacing.one },
  proofBlock: { gap: Spacing.two },
  proofImage: { width: "100%", height: 210, borderRadius: 12 },
  terminalScreen: { flex: 1, padding: Spacing.four, justifyContent: "center", gap: Spacing.three },
  terminalTitle: { fontSize: 26, lineHeight: 32 },
  terminalFooter: { marginTop: Spacing.four },
  checkCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  errorCard: { borderColor: "#DC2626" },
  errorText: { color: "#DC2626" },
  successCard: { borderColor: "#15803D" },
  successText: { color: "#15803D" },
});
