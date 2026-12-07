import type { IncomingMessage, ServerResponse } from 'node:http';
import { checkSlidingRateLimit, getClientIp, sendJson } from './_lib/security.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const ip = getClientIp(req);
  const limit = checkSlidingRateLimit(`health:${ip}`, 60, 15 * 60 * 1000);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSeconds));
    sendJson(res, 429, { error: 'Rate limit exceeded.', retryAfterSeconds: limit.retryAfterSeconds });
    return;
  }

  sendJson(res, 200, {
    ok: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
}
