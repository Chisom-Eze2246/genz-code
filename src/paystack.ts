import { WebsiteType } from './firebase';

export const PAYSTACK_DEPOSIT_GUIDE: Record<
  WebsiteType,
  { label: string; depositAmount: string }
> = {
  'Portfolio Website': {
    label: 'Portfolio / Starter (50% Deposit)',
    depositAmount: '₦75,000',
  },
  'Business Website': {
    label: 'Professional Business (50% Deposit)',
    depositAmount: '₦125,000',
  },
  'E-commerce Store': {
    label: 'E-Commerce Store (50% Deposit)',
    depositAmount: '₦250,000',
  },
  'Premium Custom': {
    label: 'Premium Custom (50% Deposit)',
    depositAmount: '₦350,000+',
  },
};

const RAW_PAYSTACK_LINKS: Record<WebsiteType, string | undefined> = {
  'Portfolio Website':
    import.meta.env.VITE_PAYSTACK_LINK_PORTFOLIO || 'https://paystack.shop/pay/mn9z7sa74l',
  'Business Website':
    import.meta.env.VITE_PAYSTACK_LINK_BUSINESS || 'https://paystack.shop/pay/s4pe65r574',
  'E-commerce Store':
    import.meta.env.VITE_PAYSTACK_LINK_ECOMMERCE || 'https://paystack.shop/pay/p1pn6jn4kw',
  'Premium Custom':
    import.meta.env.VITE_PAYSTACK_LINK_CUSTOM || 'https://paystack.shop/pay/n84z0mfdpy',
};

function sanitizePaystackUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const isPaystackHost =
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'paystack.com' ||
        parsed.hostname === 'paystack.shop' ||
        parsed.hostname.endsWith('.paystack.com') ||
        parsed.hostname.endsWith('.paystack.shop'));
    return isPaystackHost ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function getPaystackPaymentUrl(
  websiteType: WebsiteType | string,
  customerEmail?: string
): string | null {
  const specificRaw =
    websiteType in RAW_PAYSTACK_LINKS
      ? RAW_PAYSTACK_LINKS[websiteType as WebsiteType]
      : undefined;
  const fallbackRaw = import.meta.env.VITE_PAYSTACK_LINK_DEPOSIT;

  const validUrl = sanitizePaystackUrl(specificRaw) || sanitizePaystackUrl(fallbackRaw);
  if (!validUrl) return null;

  try {
    const url = new URL(validUrl);
    if (customerEmail && customerEmail.includes('@')) {
      url.searchParams.set('email', customerEmail.trim());
    }
    return url.toString();
  } catch {
    return validUrl;
  }
}

export function getDepositInfo(websiteType: WebsiteType | string) {
  if (websiteType in PAYSTACK_DEPOSIT_GUIDE) {
    return PAYSTACK_DEPOSIT_GUIDE[websiteType as WebsiteType];
  }
  return PAYSTACK_DEPOSIT_GUIDE['Business Website'];
}
