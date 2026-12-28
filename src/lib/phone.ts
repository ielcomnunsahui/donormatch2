/**
 * Shared Nigerian phone normalization and multi-number CSV parser.
 * Handles 0803..., 234803..., +234 0803..., bare 10-digit 803..., and
 * messy CSV strings containing multiple numbers separated by /, ;, or commas.
 */

export interface ParsedPhoneEntry {
  display: string;
  telHref: string;
  waNumber: string;
}

const PLACEHOLDER_DIGITS = new Set([
  "2348033333333",
  "08033333333",
  "8033333333",
]);

export function normalizeNgDigits(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  // Handle common typo like +234 0803...
  if (digits.startsWith("2340") && digits.length >= 13) {
    digits = `234${digits.slice(4)}`;
  } else if (digits.startsWith("0") && digits.length >= 10 && digits.length <= 11) {
    digits = `234${digits.slice(1)}`;
  } else if (!digits.startsWith("234") && digits.length === 10 && /^[789]/.test(digits)) {
    digits = `234${digits}`;
  }
  return digits;
}

export function normalizeNgPhone(raw: string): string {
  const digits = normalizeNgDigits(raw);
  if (!digits) return "";
  return `+${digits}`;
}

export function whatsappPhone(phone: string): string {
  return normalizeNgDigits(phone);
}

export function isPlaceholderPhone(raw: string): boolean {
  const digits = normalizeNgDigits(raw);
  return !digits || PLACEHOLDER_DIGITS.has(digits) || PLACEHOLDER_DIGITS.has(raw.replace(/\D/g, ""));
}

/**
 * Splits multi-number CSV phone strings such as:
 *   "0803 123 4567 / Emergency +234 809 000 1111"
 * into clean, individually dialable entries.
 */
export function parsePhoneList(raw: string | null | undefined): ParsedPhoneEntry[] {
  if (!raw) return [];
  const parts = raw
    .split(/[/;|,]|\bEmergency\b|\bor\b/i)
    .map((s) => s.replace(/^[:\-\s]+|[:\-\s]+$/g, "").trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const out: ParsedPhoneEntry[] = [];

  for (const part of parts) {
    const digits = normalizeNgDigits(part);
    if (digits.length < 7 || isPlaceholderPhone(part)) continue;
    if (seen.has(digits)) continue;
    seen.add(digits);
    out.push({
      display: part,
      telHref: `tel:+${digits}`,
      waNumber: digits,
    });
  }
  return out;
}

export function isValidNgPhone(raw: string): boolean {
  const digits = normalizeNgDigits(raw);
  return /^234[789][01]\d{8}$/.test(digits) || (digits.length >= 10 && digits.length <= 15);
}
