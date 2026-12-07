import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  type BookingPayload,
  checkSlidingRateLimit,
  getClientIp,
  readJsonBody,
  sendJson,
  validateBookingBody,
  verifyTurnstileToken,
} from '../_lib/security.ts';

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
  const limit = checkSlidingRateLimit(`preflight:${ip}`, 3, 15 * 60 * 1000);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSeconds));
    sendJson(res, 429, {
      error:
        'Too many booking attempts from this network. Please wait 15 minutes or reach us directly on WhatsApp.',
      retryAfterSeconds: limit.retryAfterSeconds,
    });
    return;
  }

  let body: BookingPayload;
  try {
    body = await readJsonBody<BookingPayload>(req, 16 * 1024);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON request body.' });
    return;
  }

  const parsed = validateBookingBody(body);
  if (!parsed.ok) {
    sendJson(res, parsed.status, { error: parsed.error });
    return;
  }

  const turnstile = await verifyTurnstileToken(body.turnstileToken, ip);
  if ('error' in turnstile) {
    sendJson(res, turnstile.status, { error: turnstile.error });
    return;
  }

  sendJson(res, 200, { ok: true });
}
