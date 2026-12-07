import crypto from 'node:crypto';
import type { AllowedWebsiteType } from './security.ts';
import { constantTimeHexEqual, emitSecurityAlert } from './security.ts';

/**
 * Authoritative server-side package deposit amounts in Nigerian Kobo (NGN * 100).
 * Never trust a price or currency sent from the browser.
 */
export const SERVER_DEPOSIT_CATALOG_KOBO: Record<
  AllowedWebsiteType,
  { amountKobo: number; displayNaira: string; currency: 'NGN' }
> = {
  'Portfolio Website': {
    amountKobo: 75_000 * 100, // ₦75,000 deposit
    displayNaira: '₦75,000',
    currency: 'NGN',
  },
  'Business Website': {
    amountKobo: 125_000 * 100, // ₦125,000 deposit
    displayNaira: '₦125,000',
    currency: 'NGN',
  },
  'E-commerce Store': {
    amountKobo: 250_000 * 100, // ₦250,000 deposit
    displayNaira: '₦250,000',
    currency: 'NGN',
  },
  'Premium Custom': {
    amountKobo: 350_000 * 100, // ₦350,000 minimum deposit
    displayNaira: '₦350,000+',
    currency: 'NGN',
  },
};

const PAYSTACK_REF_PATTERN = /^[a-zA-Z0-9._-]{6,100}$/;

// In-memory idempotency cache for webhook events and verified payment references
const processedWebhookEvents = new Map<string, number>();
const EVENT_TTL_MS = 24 * 60 * 60 * 1000;

export function hasProcessedWebhookEvent(eventKey: string): boolean {
  const ts = processedWebhookEvents.get(eventKey);
  if (!ts) return false;
  if (Date.now() - ts > EVENT_TTL_MS) {
    processedWebhookEvents.delete(eventKey);
    return false;
  }
  return true;
}

export function markWebhookEventProcessed(eventKey: string) {
  processedWebhookEvents.set(eventKey, Date.now());
  if (processedWebhookEvents.size > 5000) {
    const firstKey = processedWebhookEvents.keys().next().value;
    if (firstKey) processedWebhookEvents.delete(firstKey);
  }
}

export function getPaystackSecretKey():
  | { ok: true; key: string; isTest: boolean }
  | { ok: false; status: number; error: string } {
  const key = (process.env.PAYSTACK_SECRET_KEY || '').trim();
  if (!key) {
    return {
      ok: false,
      status: 503,
      error: 'Paystack server verification is not configured yet (missing PAYSTACK_SECRET_KEY).',
    };
  }

  if (key.startsWith('pk_')) {
    return {
      ok: false,
      status: 500,
      error: 'Server configuration error: a Paystack public key (pk_) cannot be used on the server.',
    };
  }

  if (!key.startsWith('sk_test_') && !key.startsWith('sk_live_')) {
    return {
      ok: false,
      status: 500,
      error: 'Server configuration error: invalid PAYSTACK_SECRET_KEY format.',
    };
  }

  const isTest = key.startsWith('sk_test_');
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
  if (isProd && isTest && process.env.PAYSTACK_ALLOW_TEST_IN_PROD !== 'true') {
    return {
      ok: false,
      status: 500,
      error: 'Live mode requires a Paystack sk_live_ key in production.',
    };
  }

  return { ok: true, key, isTest };
}

export function isValidPaystackReference(reference: unknown): reference is string {
  return typeof reference === 'string' && PAYSTACK_REF_PATTERN.test(reference.trim());
}

export function verifyPaystackSignature(rawBody: Buffer, signatureHeader: unknown): boolean {
  const secretResult = getPaystackSecretKey();
  if (!secretResult.ok) return false;
  if (typeof signatureHeader !== 'string' || !signatureHeader.trim()) return false;

  const expectedHex = crypto
    .createHmac('sha512', secretResult.key)
    .update(rawBody)
    .digest('hex');

  return constantTimeHexEqual(expectedHex, signatureHeader.trim().toLowerCase());
}

export function resolveExpectedAmountKobo(websiteType?: unknown): number | null {
  if (typeof websiteType !== 'string') return null;
  if (websiteType in SERVER_DEPOSIT_CATALOG_KOBO) {
    return SERVER_DEPOSIT_CATALOG_KOBO[websiteType as AllowedWebsiteType].amountKobo;
  }
  return null;
}

export interface PaystackVerifyOutcome {
  ok: boolean;
  status: number;
  verified?: boolean;
  reference?: string;
  amountKobo?: number;
  amountNaira?: number;
  currency?: string;
  paidAt?: string | null;
  channel?: string | null;
  websiteType?: string | null;
  error?: string;
}

export async function verifyPaystackTransactionOnServer(
  reference: string,
  expectedWebsiteType?: unknown
): Promise<PaystackVerifyOutcome> {
  if (!isValidPaystackReference(reference)) {
    return { ok: false, status: 400, error: 'Invalid payment reference format.' };
  }

  const secretResult = getPaystackSecretKey();
  if (secretResult.ok === false) {
    return { ok: false, status: secretResult.status, error: secretResult.error };
  }

  const cleanRef = reference.trim();

  try {
    const response = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(cleanRef)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${secretResult.key}`,
          Accept: 'application/json',
        },
      }
    );

    const payload = (await response.json().catch(() => null)) as {
      status?: boolean;
      message?: string;
      data?: {
        status?: string;
        reference?: string;
        amount?: number;
        currency?: string;
        paid_at?: string | null;
        channel?: string | null;
        metadata?: {
          websiteType?: string;
          expectedAmountKobo?: number;
        };
      };
    } | null;

    if (!response.ok || !payload?.status || !payload.data) {
      return {
        ok: false,
        status: response.status === 404 ? 404 : 502,
        error: payload?.message || 'Unable to verify transaction with Paystack.',
      };
    }

    const tx = payload.data;

    if (tx.status !== 'success') {
      return {
        ok: false,
        status: 402,
        verified: false,
        reference: cleanRef,
        error: `Transaction is not paid (status: ${tx.status || 'unknown'}).`,
      };
    }

    if (tx.currency !== 'NGN') {
      await emitSecurityAlert('Paystack Currency Mismatch', {
        reference: cleanRef,
        expectedCurrency: 'NGN',
        actualCurrency: tx.currency,
      });
      return {
        ok: false,
        status: 400,
        verified: false,
        reference: cleanRef,
        error: 'Currency mismatch detected. Expected NGN.',
      };
    }

    const paidKobo = typeof tx.amount === 'number' ? tx.amount : 0;
    const metaWebsiteType = tx.metadata?.websiteType || expectedWebsiteType;
    const catalogExpected = resolveExpectedAmountKobo(metaWebsiteType);
    const minimumExpectedKobo =
      typeof tx.metadata?.expectedAmountKobo === 'number' && tx.metadata.expectedAmountKobo > 0
        ? Math.max(tx.metadata.expectedAmountKobo, catalogExpected || 0)
        : catalogExpected;

    if (minimumExpectedKobo !== null && paidKobo < minimumExpectedKobo) {
      await emitSecurityAlert('Paystack Amount Tampering / Underpayment', {
        reference: cleanRef,
        expectedMinKobo: minimumExpectedKobo,
        actualPaidKobo: paidKobo,
        websiteType: metaWebsiteType,
      });
      return {
        ok: false,
        status: 400,
        verified: false,
        reference: cleanRef,
        error: 'Paid amount is lower than the expected deposit amount.',
      };
    }

    return {
      ok: true,
      status: 200,
      verified: true,
      reference: tx.reference || cleanRef,
      amountKobo: paidKobo,
      amountNaira: paidKobo / 100,
      currency: tx.currency,
      paidAt: tx.paid_at || null,
      channel: tx.channel || null,
      websiteType: typeof metaWebsiteType === 'string' ? metaWebsiteType : null,
    };
  } catch (err) {
    console.error('Paystack verify error:', err);
    return {
      ok: false,
      status: 502,
      error: 'Could not reach Paystack verification API.',
    };
  }
}
