/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PAYSTACK_PUBLIC_KEY?: string;
  readonly VITE_TURNSTILE_SITE_KEY?: string;
  readonly VITE_PAYSTACK_LINK_DEPOSIT?: string;
  readonly VITE_PAYSTACK_LINK_PORTFOLIO?: string;
  readonly VITE_PAYSTACK_LINK_BUSINESS?: string;
  readonly VITE_PAYSTACK_LINK_ECOMMERCE?: string;
  readonly VITE_PAYSTACK_LINK_CUSTOM?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
