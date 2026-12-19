/**
 * Masks personal phone numbers, emails, and detailed personal addresses for public display
 * (e.g., "0912 345 097" -> "****097", "Số 12, Tổ 3, Ấp Mỹ Thuận, xã Mỹ Thọ" -> "****, xã Mỹ Thọ").
 * Full unmasked contact details remain intact inside the authenticated Admin Portal.
 */

const PHONE_REGEX = /(?:\+?84|0)(?:[\s.\-()]*\d){7,10}/g;
const EMAIL_REGEX = /([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;

function maskPhoneSegment(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 4) return '****';
  return `****${digits.slice(-3)}`;
}

function maskEmailSegment(local: string, domain: string): string {
  if (!local) return `****@${domain}`;
  return `${local.slice(0, 1)}****@${domain}`;
}

function maskSingleAddressSegment(segment: string): string {
  const trimmed = segment.trim();
  if (!trimmed) return '';
  if (trimmed.includes('****')) return trimmed;

  const commaParts = trimmed
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  if (commaParts.length >= 2) {
    return `****, ${commaParts[commaParts.length - 1]}`;
  }

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `**** ${words[words.length - 1]}`;
  }

  if (trimmed.length <= 4) return '****';
  return `****${trimmed.slice(-3)}`;
}

export function maskPersonalContact(
  value?: string,
  options?: { isOrganization?: boolean },
): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (!trimmed) return '';

  const isOrg = Boolean(options?.isOrganization);

  // Check if entire string is just a phone number (with spaces, dots, hyphens, parens)
  const digitsOnly = trimmed.replace(/\D/g, '');
  const nonPhoneChars = trimmed.replace(/[\d\s.+\-()]/g, '');
  if (digitsOnly.length >= 7 && nonPhoneChars.length === 0) {
    return `****${digitsOnly.slice(-3)}`;
  }

  // Mask embedded phone numbers and email addresses
  let masked = trimmed.replace(PHONE_REGEX, (match) => maskPhoneSegment(match));
  masked = masked.replace(EMAIL_REGEX, (_match, local: string, domain: string) =>
    maskEmailSegment(local, domain),
  );

  // For agencies / organizations, keep their official street/office address readable
  if (isOrg) {
    return masked;
  }

  // If after masking phones/emails there are no extra letters/digits outside labels & masked tokens, return as-is
  const strippedCheck = masked
    .replace(/\*\*\*\*[^\s,;|/-]*/g, '')
    .replace(/\b(?:sđt|sdt|đt|dt|điện thoại|zalo|email|mail|liên hệ)\s*:?/gi, '')
    .replace(/[\s,;|/\-:().]+/g, '');
  if (strippedCheck.length === 0) {
    return masked;
  }

  // Split by major delimiters (e.g., "0912345097 - Số 12, Ấp Mỹ Thuận, xã Mỹ Thọ")
  const chunks = masked.split(/\s*(?:\||;|\/|\s+-\s+|\s+·\s+)\s*/).filter(Boolean);
  const maskedChunks = chunks.map((chunk) => {
    // If chunk already consists of masked phone/email (+ optional label), keep it
    const chunkCheck = chunk
      .replace(/\*\*\*\*[^\s,;|/-]*/g, '')
      .replace(/\b(?:sđt|sdt|đt|dt|điện thoại|zalo|email|mail|liên hệ)\s*:?/gi, '')
      .replace(/[\s,.:-]+/g, '');
    if (chunkCheck.length === 0) {
      return chunk;
    }
    return maskSingleAddressSegment(chunk);
  });

  return maskedChunks.join(' · ');
}
