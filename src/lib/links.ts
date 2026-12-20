const DEFAULT_WEB_APP_URL = "https://safdealy--dc8xscv8b4.expo.app";

function normalizeHttpOrigin(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Builds a validated HTTP/HTTPS invite link for `/deal/[id]?token=...`.
 * Uses `EXPO_PUBLIC_APP_URL` when valid, then browser `window.location.origin`
 * on Expo Web, and falls back to the hosted SafeDeal web origin on native.
 */
export function buildDealInviteUrl(dealId: string, inviteToken: string): string {
  const configuredOrigin = normalizeHttpOrigin(process.env.EXPO_PUBLIC_APP_URL);
  const webOrigin =
    typeof window !== "undefined" ? normalizeHttpOrigin(window.location?.origin) : null;

  const origin = configuredOrigin ?? webOrigin ?? DEFAULT_WEB_APP_URL;
  const url = new URL(`/deal/${encodeURIComponent(dealId)}`, origin);
  url.searchParams.set("token", inviteToken);
  return url.toString();
}
