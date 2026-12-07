import type { IncomingMessage, ServerResponse } from 'node:http';
import { emitSecurityAlert, readRawRequestBody, sendJson } from '../_lib/security.ts';
import {
  hasProcessedWebhookEvent,
  markWebhookEventProcessed,
  resolveExpectedAmountKobo,
  verifyPaystackSignature,
} from '../_lib/paystack.ts';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  let rawBody: Buffer;
  try {
    rawBody = await readRawRequestBody(req, 128 * 1024);
  } catch {
    sendJson(res, 413, { error: 'Webhook payload too large.' });
    return;
  }

  const signature = req.headers['x-paystack-signature'];
  if (!verifyPaystackSignature(rawBody, signature)) {
    await emitSecurityAlert('Invalid Paystack Webhook Signature', {
      hasSignatureHeader: Boolean(signature),
    });
    sendJson(res, 401, { error: 'Invalid webhook signature.' });
    return;
  }

  let event: {
    event?: string;
    data?: {
      id?: number | string;
      reference?: string;
      amount?: number;
      currency?: string;
      status?: string;
      metadata?: { websiteType?: string; expectedAmountKobo?: number };
    };
  };

  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    sendJson(res, 400, { error: 'Malformed webhook JSON.' });
    return;
  }

  const eventName = String(event.event || '');
  const ref = String(event.data?.reference || event.data?.id || '');
  const idempotencyKey = `${eventName}:${ref}`;

  if (ref && hasProcessedWebhookEvent(idempotencyKey)) {
    sendJson(res, 200, { received: true, duplicate: true });
    return;
  }

  if (ref) {
    markWebhookEventProcessed(idempotencyKey);
  }

  if (eventName === 'charge.success' && event.data) {
    const amount = typeof event.data.amount === 'number' ? event.data.amount : 0;
    const currency = event.data.currency;
    const websiteType = event.data.metadata?.websiteType;
    const catalogMin = resolveExpectedAmountKobo(websiteType);
    const metaMin =
      typeof event.data.metadata?.expectedAmountKobo === 'number'
        ? event.data.metadata.expectedAmountKobo
        : null;
    const expectedMin = metaMin && catalogMin ? Math.max(metaMin, catalogMin) : metaMin ?? catalogMin;

    if (currency !== 'NGN' || (expectedMin !== null && amount < expectedMin)) {
      await emitSecurityAlert('Paystack Webhook Amount or Currency Mismatch', {
        reference: ref,
        currency,
        paidKobo: amount,
        expectedMinKobo: expectedMin,
        websiteType,
      });
    } else {
      console.info(
        '[PAYSTACK_WEBHOOK_VERIFIED]',
        JSON.stringify({ event: eventName, reference: ref, amountKobo: amount, currency })
      );
    }
  } else if (eventName === 'charge.dispute.create' || eventName === 'transfer.failed') {
    await emitSecurityAlert(`Paystack Alert: ${eventName}`, {
      reference: ref,
      amountKobo: event.data?.amount,
      currency: event.data?.currency,
    });
  }

  // Always acknowledge quickly with 200 OK so Paystack does not retry unnecessarily
  sendJson(res, 200, { received: true });
}
