/**
 * Runtime-safe URL, origin, and WhatsApp sanitization helpers.
 * Compatible with Cloudflare Workers (workerd), Node.js, and browsers.
 */

const BLOCKED_SCHEMES = ['javascript:', 'data:', 'vbscript:', 'file:'];

export function sanitizeExternalUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (BLOCKED_SCHEMES.some((scheme) => lower.startsWith(scheme))) {
    return null;
  }

  // Allow safe root-relative asset paths like /activity_atv_jungle.jpg
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeImageUrl(raw: unknown, fallback = ''): string {
  const safe = sanitizeExternalUrl(raw);
  return safe ?? fallback;
}

export function isValidImageUrlInput(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return sanitizeExternalUrl(trimmed) !== null;
}

export function sanitizeWhatsappNumber(raw: unknown, fallback = '6285739399365'): string {
  if (typeof raw !== 'string') return fallback;
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 16) return fallback;
  return digits;
}

export function formatWhatsappDisplay(digits: string): string {
  const clean = digits.replace(/\D/g, '');
  if (clean.startsWith('62') && clean.length >= 11) {
    const rest = clean.slice(2);
    const part1 = rest.slice(0, 3);
    const part2 = rest.slice(3, 7);
    const part3 = rest.slice(7);
    return `+62 ${part1}${part2 ? `-${part2}` : ''}${part3 ? `-${part3}` : ''}`;
  }
  return `+${clean}`;
}

export function buildWhatsappUrl(phoneDigits: string, message: string): string {
  const clean = sanitizeWhatsappNumber(phoneDigits);
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

export function slugifyId(input: string, prefix = 'item'): string {
  const slug = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || `${prefix}-${Date.now().toString(36)}`;
}

export function normalizeOrigin(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function generateBookingCode(prefix: string): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `${prefix.toUpperCase().slice(0, 3)}-${y}${m}${d}-${suffix}`;
}
