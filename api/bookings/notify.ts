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
  const limit = checkSlidingRateLimit(`notify:${ip}`, 3, 15 * 60 * 1000);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSeconds));
    sendJson(res, 429, {
      error: 'Too many booking notifications sent. Please wait 15 minutes before submitting again.',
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

  const web3FormsKey = (process.env.WEB3FORMS_ACCESS_KEY || '').trim();
  if (!web3FormsKey) {
    sendJson(res, 200, { ok: true, delivered: false });
    return;
  }

  const { name, email, phone, business, websiteType, budget, message } = parsed.data;

  try {
    const emailResponse = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        access_key: web3FormsKey,
        subject: `New GENZ CODE Project Booking: ${name} (${websiteType})`,
        from_name: 'GENZ CODE Website',
        replyto: email,
        name,
        email,
        phone,
        business: business || 'Not specified',
        website_type: websiteType,
        budget: budget || 'Not specified',
        message: message || 'No additional requirements provided.',
        botcheck: '',
      }),
    });

    if (!emailResponse.ok) {
      sendJson(res, 502, { ok: false, error: 'Upstream email relay returned an error.' });
      return;
    }

    sendJson(res, 200, { ok: true, delivered: true });
  } catch {
    sendJson(res, 502, { ok: false, error: 'Could not reach email notification service.' });
  }
}
