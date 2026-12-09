import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';
import {
  ALLOWED_WEBSITE_TYPES,
  type AllowedWebsiteType,
  BOOKING_LIMITS,
  checkSlidingRateLimit,
  getClientIp,
  readJsonBody,
  sanitizeSingleLine,
  sendJson,
} from '../_lib/security.ts';
import { getPaystackSecretKey, SERVER_DEPOSIT_CATALOG_KOBO } from '../_lib/paystack.ts';

function getSafeCallbackUrl(req: IncomingMessage): string {
  const configured = (process.env.APP_URL || '').trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.hostname === 'localhost') {
        return `${parsed.origin}/thank-you?payment=verify`;
      }
    } catch {
      // Fallback below
    }
  }

  const hostHeader = String(req.headers.host || '').trim();
  const isAllowedHost =
    hostHeader === 'genzcode.org' ||
    hostHeader === 'www.genzcode.org' ||
    hostHeader.endsWith('.vercel.app') ||
    hostHeader.startsWith('localhost:');

  if (isAllowedHost) {
    const protocol = hostHeader.startsWith('localhost:') ? 'http:' : 'https:';
    return `${protocol}//${hostHeader}/thank-you?payment=verify`;
  }

  return 'https://genzcode.org/thank-you?payment=verify';
}

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse
) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const ip = getClientIp(req);
  const limit = checkSlidingRateLimit(`paystack-init:${ip}`, 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSeconds));
    sendJson(res, 429, {
      error: 'Too many checkout requests. Please wait a few minutes.',
      retryAfterSeconds: limit.retryAfterSeconds,
    });
    return;
  }

  const secretResult = getPaystackSecretKey();
  if ('error' in secretResult) {
    sendJson(res, secretResult.status, { error: secretResult.error });
    return;
  }

  let body: { email?: unknown; websiteType?: unknown; bookingId?: unknown };
  try {
    body = await readJsonBody(req, 8 * 1024);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request body.' });
    return;
  }

  const email = sanitizeSingleLine(body.email, BOOKING_LIMITS.EMAIL_MAX).toLowerCase();
  if (!email || !BOOKING_LIMITS.EMAIL_PATTERN.test(email)) {
    sendJson(res, 400, { error: 'A valid customer email is required.' });
    return;
  }

  const rawType = typeof body.websiteType === 'string' ? body.websiteType.trim() : '';
  if (!(ALLOWED_WEBSITE_TYPES as readonly string[]).includes(rawType)) {
    sendJson(res, 400, { error: 'Invalid package type selected.' });
    return;
  }

  const websiteType = rawType as AllowedWebsiteType;
  const catalogEntry = SERVER_DEPOSIT_CATALOG_KOBO[websiteType];
  const reference = `gzc_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
  const bookingId = sanitizeSingleLine(body.bookingId, 128);

  try {
    const paystackRes = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretResult.key}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        email,
        amount: catalogEntry.amountKobo,
        currency: catalogEntry.currency,
        reference,
        callback_url: getSafeCallbackUrl(req),
        metadata: {
          websiteType,
          expectedAmountKobo: catalogEntry.amountKobo,
          bookingId: bookingId || undefined,
        },
      }),
    });

    const data = (await paystackRes.json().catch(() => null)) as {
      status?: boolean;
      message?: string;
      data?: { authorization_url?: string; reference?: string; access_code?: string };
    } | null;

    if (!paystackRes.ok || !data?.status || !data.data?.authorization_url) {
      sendJson(res, 502, {
        error: data?.message || 'Could not initialize Paystack transaction.',
      });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      authorizationUrl: data.data.authorization_url,
      reference: data.data.reference || reference,
      amountKobo: catalogEntry.amountKobo,
      currency: catalogEntry.currency,
    });
  } catch {
    sendJson(res, 502, { error: 'Could not reach Paystack initialization service.' });
  }
}
