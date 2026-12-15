/**
 * Normalizes and validates a 10-digit Indian mobile number into +91XXXXXXXXXX.
 * Returns null if the input is not a valid 10-digit Indian mobile number.
 */
export function normalizeIndianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  let tenDigits = digits;

  if (digits.length === 12 && digits.startsWith("91")) {
    tenDigits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    tenDigits = digits.slice(1);
  }

  if (!/^[6-9]\d{9}$/.test(tenDigits)) {
    return null;
  }

  return `+91${tenDigits}`;
}

export function formatTelUrl(phone: string): string {
  const normalized = normalizeIndianPhone(phone) ?? phone.replace(/\s+/g, "");
  return `tel:${normalized}`;
}

export function formatWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizeIndianPhone(phone) ?? phone;
  const digitsOnly = normalized.replace(/\D/g, "");
  return `https://wa.me/${digitsOnly}?text=${encodeURIComponent(message)}`;
}
