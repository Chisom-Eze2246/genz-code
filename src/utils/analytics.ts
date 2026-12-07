import firebaseConfig from '../../firebase-applet-config.json';

declare global {
  interface Window {
    dataLayer?: unknown[][];
    gtag?: (...args: unknown[]) => void;
  }
}

const GA_MEASUREMENT_ID_PATTERN = /^(G|GT|AW)-[A-Z0-9]{4,20}$/i;

function resolveMeasurementId(): string | null {
  const fromEnv = (import.meta.env.VITE_GA_MEASUREMENT_ID || '').trim();
  const fromFirebase = (firebaseConfig.measurementId || '').trim();
  const candidate = fromEnv || fromFirebase;
  if (!candidate || !GA_MEASUREMENT_ID_PATTERN.test(candidate)) {
    return null;
  }
  return candidate.toUpperCase();
}

let initializedId: string | null = null;

export function isAnalyticsConfigured(): boolean {
  return resolveMeasurementId() !== null;
}

export function initGoogleAnalytics(): string | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  const measurementId = resolveMeasurementId();
  if (!measurementId) {
    return null;
  }

  if (initializedId === measurementId) {
    return measurementId;
  }

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
  }

  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    send_page_view: true,
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  const scriptSelector = `script[src^="https://www.googletagmanager.com/gtag/js"]`;
  if (!document.querySelector(scriptSelector)) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    document.head.appendChild(script);
  }

  initializedId = measurementId;
  return measurementId;
}

export function trackPageView(pagePath?: string): void {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function' || !initializedId) {
    return;
  }

  const resolvedPath =
    pagePath || `${window.location.pathname}${window.location.search}${window.location.hash}`;

  window.gtag('event', 'page_view', {
    page_path: resolvedPath,
    page_location: window.location.href,
    page_title: document.title,
  });
}

export type AnalyticsEventParams = Record<string, string | number | boolean>;

export function trackEvent(eventName: string, params?: AnalyticsEventParams): void {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function' || !initializedId) {
    return;
  }

  window.gtag('event', eventName, params);
}
