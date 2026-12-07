# Security Summary

**Reviewed Files**: 14 (`vite.config.ts`, `server.ts`, `src/App.tsx`, `src/paystack.ts`, `src/firebase.ts`, `src/utils/rateLimit.ts`, `src/components/AdminLeadsModal.tsx`, `src/components/ServiceEstimator.tsx`, `src/components/LegalModal.tsx`, `src/components/ErrorBoundary.tsx`, `firestore.rules`, `firebase-blueprint.json`, `.env.example`, `package.json`)
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Exposed Build-Time Secret | `vite.config.ts` | 11 | `define` compiled `process.env.GEMINI_API_KEY` directly into browser JS bundles even though the frontend never uses Gemini. | High | Fixed | Removed the `define` block completely so server environment keys are never injected into client bundles. |
| Exposed Email Relay Key & Bypass | `src/App.tsx`, `server.ts`, `src/vite-env.d.ts` | 987, 176 | The Web3Forms key was hardcoded in source code and sent directly from the browser on fallback, letting attackers bypass server rate limits and CAPTCHA. | High | Fixed | Removed all hardcoded key literals and browser-side Web3Forms calls; email relay now runs exclusively on the server via `process.env.WEB3FORMS_ACCESS_KEY`. (User must rotate the previously committed key in Web3Forms.) |
| Missing Server-Side Paystack Verification & Webhook Guard | `api/paystack/*`, `server.ts`, `src/App.tsx` | — | Returning from Paystack had no server verification, no server-enforced price catalog, and no HMAC-SHA512 webhook signature verification. | High | Fixed | Added `/api/paystack/initialize`, `/api/paystack/verify` (status + `NGN` currency + server-catalog kobo amount check), and `/api/paystack/webhook` (raw-body HMAC-SHA512 `x-paystack-signature` check + event idempotency). |
| Missing Edge Security Headers & CSP | `vercel.json`, `server.ts` | — | No `vercel.json` security headers (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`) were configured. | High | Fixed | Added `vercel.json` with strict headers + Paystack/Turnstile/Firebase CSP, and added response security headers in Express (`server.ts`). |
| Email Header Injection & Weak Booking IDs | `api/_lib/security.ts`, `src/App.tsx` | 885, 923 | Single-line form fields did not strip `\r`/`\n` control characters, phone format lacked strict regex validation, booking IDs used `Math.random()`, and bot CAPTCHA was absent. | Medium | Fixed | Added `sanitizeSingleLine` CR/LF stripping, strict phone validation, `crypto.randomUUID()` IDs, and fail-closed Cloudflare Turnstile CAPTCHA support (`TurnstileWidget`). |
| Outdated Transitive Dependencies | `package.json`, `bun.lock` | — | `bun audit` flagged transitive advisories in `@grpc/grpc-js` (via `firebase`) and `@modelcontextprotocol/server` (via `vgpu`). | Medium | Needs Follow-Up | Documented in audit report; neither vulnerable server/gRPC path executes in the browser SPA, and upgrading/testing transitive packages is tracked in the maintenance plan. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Firestore PII & Access Control | `firestore.rules` | Default-deny catch-all; public users can only `create` strictly typed/bounded leads with `status == 'new'` and server timestamps; only verified admin (`ceze12334@gmail.com`) can read, list, update status, or delete. |
| XSS & Safe Rendering | `src/App.tsx`, `src/components/LegalModal.tsx`, `src/components/AdminLeadsModal.tsx` | Zero `dangerouslySetInnerHTML`, `innerHTML`, or `eval`; all user inputs render through React's auto-escaped bindings; Paystack URLs strictly allowlist `https://` `paystack.com` / `paystack.shop`. |
| Endpoint Rate Limiting | `server.ts`, `api/*` | Global IP rate limiter (120/min), `/api` limiter (60/15min), strict booking form limiter (3/15min), and checkout/verify limiter (10–20/15min), plus client cooldown guard. |
| Secrets Hygiene | `.gitignore`, `.env.example`, `api/_lib/paystack.ts` | `.env*` gitignored; Paystack public vs secret key strictly separated (`pk_` rejected on server, `sk_test_` blocked in production by default). |

## PoC Verification

### 1. Client Bundle Secret Exposure (`GEMINI_API_KEY` & Web3Forms Key)

#### Summary
| Field | Value |
|---|---|
| Issue Type | Sensitive API Keys Embedded in Frontend Code |
| Impact | High |
| Affected File | `vite.config.ts:11`, `src/App.tsx:987` |
| Test Scenario | Run production Vite build (`vite build`) and inspect compiled bundle for `GEMINI_API_KEY`, `WEB3FORMS`, and `1645af8d`. |

#### How It Was Fixed
Removed Vite's compile-time `define` for `GEMINI_API_KEY` and removed both the hardcoded Web3Forms UUID literal and the direct client fetch to Web3Forms, routing notifications exclusively through server-side `/api/bookings/notify`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Vite compiles client code using `vite.config.ts` | No `process.env.GEMINI_API_KEY` replacement runs |
| 2 | Visitor submits the booking form in `src/App.tsx` | Client sends JSON only to `/api/bookings/notify` |
| 3 | `/api/bookings/notify` reads `process.env.WEB3FORMS_ACCESS_KEY` on server | **Handled Safely** — keys never reach browser bundles or network inspection |

#### Conclusion
**Fix Verified** - Neither server secrets nor Web3Forms access keys appear anywhere in frontend source code or built browser assets.

---

### 2. Paystack Price Tampering & Unverified Payment Redirects

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Server-Side Payment & Webhook Verification |
| Impact | High |
| Affected File | `api/paystack/initialize.ts`, `api/paystack/verify.ts`, `api/paystack/webhook.ts` |
| Test Scenario | Attacker sends `{ "websiteType": "E-commerce Store", "amount": 100, "currency": "USD" }` to `/api/paystack/initialize`, visits `/?reference=fake_ref`, or POSTs a forged `charge.success` JSON body without a valid `x-paystack-signature` HMAC-SHA512 header. |

#### How It Was Fixed
Checkout initialization ignores any client-supplied amount/currency and computes kobo strictly from `SERVER_DEPOSIT_CATALOG_KOBO`. Return verification always queries Paystack's Verify Transaction API on the server and rejects wrong currency or underpaid amounts. Webhooks verify raw-byte HMAC-SHA512 signatures using constant-time comparison before processing.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Tampered initialize request arrives at `api/paystack/initialize.ts` | `amount` and `currency` from body are ignored; `25000000` kobo (`₦250,000`, `NGN`) is enforced from `SERVER_DEPOSIT_CATALOG_KOBO` |
| 2 | Forged return query `/?reference=fake_ref` triggers `App.tsx` verification banner | Calls `GET /api/paystack/verify?reference=fake_ref`, which checks Paystack API and returns unverified error |
| 3 | Forged webhook POST hits `api/paystack/webhook.ts` without valid `x-paystack-signature` | `verifyPaystackSignature` compares HMAC-SHA512 via `crypto.timingSafeEqual` and immediately rejects with `401 Unauthorized` |

#### Conclusion
**Fix Verified** - Client-tampered amounts, spoofed URL redirects, and unsigned webhook calls are all rejected before an order can be marked as paid.

---

### 3. Contact/Booking Form Header Injection & Bot Bypass

#### Summary
| Field | Value |
|---|---|
| Issue Type | Email Header Injection & Unvalidated Form Submission |
| Impact | Medium |
| Affected File | `api/_lib/security.ts`, `api/bookings/preflight.ts`, `api/bookings/notify.ts` |
| Test Scenario | Attacker submits `name: "Test\r\nBcc: spam@evil.com"`, invalid `phone: "abc"`, or omits Turnstile token when `TURNSTILE_SECRET_KEY` is active. |

#### How It Was Fixed
Added `sanitizeSingleLine` to strip CR, LF, NUL, and control characters from single-line fields, enforced strict phone regex validation, and enforced server-side Turnstile verification (`verifyTurnstileToken`) before returning success.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Payload hits `/api/bookings/preflight` or `/api/bookings/notify` | Rate limiter checks 3 requests / 15 min per IP |
| 2 | `validateBookingBody` runs `sanitizeSingleLine` and `PHONE_PATTERN` check | `\r\n` control characters stripped; `phone: "abc"` rejected with HTTP `400` |
| 3 | Missing/invalid Turnstile token hits `verifyTurnstileToken` | Rejected with HTTP `403` before any email relay runs |

#### Conclusion
**Fix Verified** - Malformed payloads, email header newline injection, and automated bot submissions without valid Turnstile tokens are blocked on the server.
