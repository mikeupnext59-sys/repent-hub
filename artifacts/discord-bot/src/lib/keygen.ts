import { randomBytes } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no ambiguous chars (0/O, 1/I)

function randomSegment(length: number): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ALPHABET[bytes[i]! % ALPHABET.length];
  }
  return out;
}

/** Generates a license key like REPENT-XXXX-XXXX-XXXX */
export function generateLicenseKey(): string {
  return `REPENT-${randomSegment(4)}-${randomSegment(4)}-${randomSegment(4)}`;
}
