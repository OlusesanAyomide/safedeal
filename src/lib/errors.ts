const NETWORK_PATTERNS = [
  "network request failed",
  "failed to fetch",
  "load failed",
  "networkerror",
  "timed out",
  "timeout",
];

/**
 * Normalizes thrown errors and Supabase error objects into safe, user-facing
 * messages while mapping offline/timeout failures to actionable guidance.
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

  return normalized;
}
