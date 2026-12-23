const NETWORK_PATTERNS = [
  "network request failed",
  "failed to fetch",
  "load failed",
  "networkerror",
  "timed out",
  "timeout",
  "edge function",
];

const USER_FRIENDLY_MAPPINGS: { match: string; message: string }[] = [
  { match: "invalid login credentials", message: "Incorrect email or password. Please try again." },
  {
    match: "email not confirmed",
    message: "Please verify your email address from your inbox before signing in.",
  },
  {
    match: "user already registered",
    message: "An account with this email already exists. Try signing in instead.",
  },
  {
    match: "jwt expired",
    message: "Your session has expired. Please sign in again.",
  },
  {
    match: "authentication required",
    message: "Please sign in to continue.",
  },
  {
    match: "cannot release deal from state",
    message: "Funds can only be released after the deal has been funded.",
  },
  {
    match: "buyer cannot accept their own deal",
    message: "You cannot accept a deal you created. Share the link with the seller instead.",
  },
  {
    match: "acceptance denied",
    message: "This invite link is invalid or does not match your account.",
  },
  {
    match: "invite token",
    message: "This invite link is invalid or has expired. Ask the buyer for a new link.",
  },
  {
    match: "deal deadline has expired",
    message: "This deal has passed its confirmation deadline and can no longer be accepted.",
  },
  {
    match: "deal deadline has not passed yet",
    message: "This deal cannot be expired before its confirmation deadline.",
  },
  {
    match: "row-level security",
    message: "You don't have permission to perform this action.",
  },
  {
    match: "pgrst",
    message: "We couldn't load that information right now. Please try again.",
  },
  {
    match: "duplicate key value",
    message: "This action has already been recorded.",
  },
];

/**
 * Normalizes thrown errors and Supabase error objects into plain, user-facing
 * messages while hiding technical codes and mapping network/offline errors.
 */
export function formatErrorMessage(error: unknown, fallback: string): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof (error as { message: unknown }).message === "string"
        ? (error as { message: string }).message
        : "";

  const normalized = raw.trim();
  if (!normalized) return fallback;

  const lower = normalized.toLowerCase();
  if (NETWORK_PATTERNS.some((pattern) => lower.includes(pattern))) {
    return "Network connection issue. Check your internet and try again.";
  }

  for (const entry of USER_FRIENDLY_MAPPINGS) {
    if (lower.includes(entry.match)) {
      return entry.message;
    }
  }

  return normalized;
}
