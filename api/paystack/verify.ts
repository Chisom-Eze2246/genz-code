import type { IncomingMessage, ServerResponse } from 'node:http';
import { checkSlidingRateLimit, getClientIp, sendJson } from '../_lib/security.ts';
import { verifyPaystackTransactionOnServer } from '../_lib/paystack.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const ip = getClientIp(req);
  const limit = checkSlidingRateLimit(`paystack-verify:${ip}`, 20, 15 * 60 * 1000);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSeconds));
    sendJson(res, 429, {
      error: 'Too many verification checks. Please wait a moment.',
      retryAfterSeconds: limit.retryAfterSeconds,
    });
    return;
  }

  const reqUrl = new URL(req.url || '/', 'http://localhost');
  const reference = reqUrl.searchParams.get('reference') || reqUrl.searchParams.get('trxref') || '';
  const expectedType = reqUrl.searchParams.get('websiteType') || undefined;

  const outcome = await verifyPaystackTransactionOnServer(reference, expectedType);
  sendJson(res, outcome.status, outcome);
}
