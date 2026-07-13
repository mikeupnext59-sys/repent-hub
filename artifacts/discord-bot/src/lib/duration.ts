import type { KeyDuration } from "@workspace/db";

export const DURATION_CHOICES: { name: string; value: KeyDuration }[] = [
  { name: "1 Hour", value: "1h" },
  { name: "1 Day", value: "1d" },
  { name: "1 Month", value: "1mo" },
  { name: "Lifetime", value: "lifetime" },
];

export const DURATION_LABELS: Record<KeyDuration, string> = {
  "1h": "1 Hour",
  "1d": "1 Day",
  "1mo": "1 Month",
  lifetime: "Lifetime",
};

const DURATION_MS: Record<Exclude<KeyDuration, "lifetime">, number> = {
  "1h": 60 * 60 * 1000,
  "1d": 24 * 60 * 60 * 1000,
  "1mo": 30 * 24 * 60 * 60 * 1000,
};

/** Returns the expiry Date for a duration, or null for lifetime keys. */
export function computeExpiresAt(duration: KeyDuration): Date | null {
  if (duration === "lifetime") return null;
  return new Date(Date.now() + DURATION_MS[duration]);
}
