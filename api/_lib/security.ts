import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export const BOOKING_LIMITS = {
  NAME_MIN: 1,
  NAME_MAX: 120,
  EMAIL_MIN: 3,
  EMAIL_MAX: 160,
  EMAIL_PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  PHONE_MIN: 5,
  PHONE_MAX: 40,
  PHONE_PATTERN: /^[+\d\s().-]{5,40}$/,
  BUSINESS_MAX: 150,
  BUDGET_MAX: 80,
  MESSAGE_MAX: 3000,
} as const;

export const ALLOWED_WEBSITE_TYPES = [
  'Business Website',
  'E-commerce Store',
  'Portfolio Website',
  'Premium Custom',
] as const;

export type AllowedWebsiteType = (typeof ALLOWED_WEBSITE_TYPES)[number];

export interface BookingPayload {
  name?: unknown;
  email?: unknown;
  phone?: unknown;
  business?: unknown;
  websiteType?: unknown;
  budget?: unknown;
  message?: unknown;
  honeypot?: unknown;
  turnstileToken?: unknown;
}

export interface SanitizedBookingData {
  name: string;
  email: string;
  phone: string;
  business: string;
  websiteType: AllowedWebsiteType;
  budget: string;
  message: string;
}

/**
 * Strips CR, LF, NUL, and non-printable control characters to prevent
 * email header injection and log forging in single-line inputs.
 */
export function sanitizeSingleLine(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\r\n\0\x00-\x1F\x7F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Strips NUL and dangerous control characters while preserving standard newlines for multi-line messages.
 */
export function sanitizeMultiLine(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\0\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function validateBookingBody(body: BookingPayload) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false as const, status: 400, error: 'Invalid submission format.' };
  }

  if (typeof body.honeypot === 'string' && body.honeypot.trim().length > 0) {
    return { ok: false as const, status: 400, error: 'Invalid submission.' };
  }

  const name = sanitizeSingleLine(body.name, BOOKING_LIMITS.NAME_MAX);
  const email = sanitizeSingleLine(body.email, BOOKING_LIMITS.EMAIL_MAX).toLowerCase();
  const phone = sanitizeSingleLine(body.phone, BOOKING_LIMITS.PHONE_MAX);
  const business = sanitizeSingleLine(body.business, BOOKING_LIMITS.BUSINESS_MAX);
  const budget = sanitizeSingleLine(body.budget, BOOKING_LIMITS.BUDGET_MAX);
  const message = sanitizeMultiLine(body.message, BOOKING_LIMITS.MESSAGE_MAX);

  const rawType = typeof body.websiteType === 'string' ? body.websiteType.trim() : '';
  const websiteType: AllowedWebsiteType = (ALLOWED_WEBSITE_TYPES as readonly string[]).includes(
    rawType
  )
    ? (rawType as AllowedWebsiteType)
    : 'Business Website';

  if (name.length < BOOKING_LIMITS.NAME_MIN) {
    return { ok: false as const, status: 400, error: 'Full name is required.' };
  }
  if (
    email.length < BOOKING_LIMITS.EMAIL_MIN ||
    !BOOKING_LIMITS.EMAIL_PATTERN.test(email) ||
    email.includes('..')
  ) {
    return { ok: false as const, status: 400, error: 'A valid email address is required.' };
  }
  if (phone.length < BOOKING_LIMITS.PHONE_MIN || !BOOKING_LIMITS.PHONE_PATTERN.test(phone)) {
    return {
      ok: false as const,
      status: 400,
      error: 'A valid phone or WhatsApp number is required.',
    };
  }

  return {
    ok: true as const,
    data: {
      name,
      email,
      phone,
      business,
      websiteType,
      budget,
      message,
    } satisfies SanitizedBookingData,
  };
}

/**
 * Verifies Cloudflare Turnstile CAPTCHA tokens when TURNSTILE_SECRET_KEY is configured.
 * If TURNSTILE_SECRET_KEY is not yet configured in the environment, returns ok: true
 * so preview environments remain testable until Turnstile is turned on.
 */
export async function verifyTurnstileToken(
  token: unknown,
  remoteIp?: string
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const secretKey = (process.env.TURNSTILE_SECRET_KEY || '').trim();
  if (!secretKey) {
    return { ok: true };
  }

  if (typeof token !== 'string' || token.trim().length < 10 || token.length > 4096) {
    return {
      ok: false,
      status: 403,
      error: 'Please complete the human verification check and try again.',
    };
  }

  try {
    const formData = new URLSearchParams();
    formData.set('secret', secretKey);
    formData.set('response', token.trim());
    if (remoteIp) {
      formData.set('remoteip', remoteIp);
    }

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formData.toString(),
    });

    if (!res.ok) {
      return {
        ok: false,
        status: 502,
        error: 'Human verification service is temporarily unavailable. Please try again.',
      };
    }

    const outcome = (await res.json()) as { success?: boolean };
    if (!outcome.success) {
      return {
        ok: false,
        status: 403,
        error: 'Verification check expired or failed. Please try submitting again.',
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'Could not reach verification service. Please try again or use WhatsApp.',
    };
  }
}

/**
 * Lightweight in-memory sliding-window rate limiter for serverless functions.
 * Note: On Vercel serverless, use Upstash Redis or Vercel WAF for global cross-instance persistence.
 */
const serverlessRateStore = new Map<string, number[]>();

export function checkSlidingRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const existing = serverlessRateStore.get(bucketKey) || [];
  const active = existing.filter((ts) => now - ts < windowMs);

  if (active.length >= maxRequests) {
    const waitMs = Math.max(1000, windowMs - (now - active[0]));
    serverlessRateStore.set(bucketKey, active);
    return { allowed: false, retryAfterSeconds: Math.ceil(waitMs / 1000) };
  }

  active.push(now);
  serverlessRateStore.set(bucketKey, active);

  if (serverlessRateStore.size > 5000) {
    const firstKey = serverlessRateStore.keys().next().value;
    if (firstKey) serverlessRateStore.delete(firstKey);
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function getClientIp(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0].split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export async function readRawRequestBody(
  req: IncomingMessage,
  maxBytes = 64 * 1024
): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(buf);
  }

  return Buffer.concat(chunks);
}

export async function readJsonBody<T = Record<string, unknown>>(
  req: IncomingMessage & { body?: unknown },
  maxBytes = 16 * 1024
): Promise<T> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return req.body as T;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as T;
  }
  const raw = await readRawRequestBody(req, maxBytes);
  if (raw.length === 0) return {} as T;
  return JSON.parse(raw.toString('utf8')) as T;
}

export function sendJson(res: ServerResponse, statusCode: number, data: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

export function constantTimeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

/**
 * Sends high-priority operational/security alert notifications if ALERT_WEBHOOK_URL is configured
 * (e.g., Slack/Discord/monitoring webhook). Never throws.
 */
export async function emitSecurityAlert(title: string, details: Record<string, unknown>) {
  const sanitizedLog = {
    alert: title,
    timestamp: new Date().toISOString(),
    ...details,
  };
  console.warn('[SECURITY_ALERT]', JSON.stringify(sanitizedLog));

  const webhookUrl = (process.env.ALERT_WEBHOOK_URL || '').trim();
  if (!webhookUrl) return;

  try {
    const parsed = new URL(webhookUrl);
    if (parsed.protocol !== 'https:') return;

    await fetch(parsed.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: `[GENZ CODE Security Alert] ${title}`,
        details: sanitizedLog,
      }),
    });
  } catch {
    // Do not interrupt primary request flow if alert webhook fails
  }
}
