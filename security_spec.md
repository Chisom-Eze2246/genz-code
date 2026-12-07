# Security Specification & Threat Model (`security_spec.md`)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Any path not explicitly matched under `/databases/{database}/documents` is denied for both read and write.
2. **PII Isolation on `/bookings/{bookingId}`**: Booking documents contain client PII (`name`, `email`, `phone`, `business`, `message`). Unauthenticated users and non-admin signed-in users MUST NEVER be able to `get`, `list`, `update`, or `delete` any document in `/bookings`.
3. **Public Lead Intake Constraints**: Anyone visiting the website may submit a booking (`create`), ONLY if:
   - `bookingId` passes `isValidId(bookingId)` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`).
   - All required keys exist (`name`, `email`, `phone`, `websiteType`, `status`, `createdAt`, `updatedAt`) and no unallowed/ghost keys exist (`hasOnly(...)`).
   - All string fields are strictly typed and size-bounded (`name` 1–120, `email` 3–160 matching email regex, `phone` 5–40, `business` <= 150, `budget` <= 80, `message` <= 3000).
   - `websiteType` is in the strict enum (`['Business Website', 'E-commerce Store', 'Portfolio Website', 'Premium Custom']`).
   - `status` MUST be initialized as `'new'`.
   - `createdAt` and `updatedAt` MUST strictly equal `request.time`.
4. **Verified Admin Control**: Only a signed-in user with `request.auth.token.email_verified == true` and `request.auth.token.email == 'ceze12334@gmail.com'` can `get`, `list`, `update`, or `delete` bookings.
5. **Immutable Audit & Update Integrity**: During `update`, `createdAt` and lead contact fields cannot be tampered with; only `status` and `updatedAt` (`== request.time`) may change, and terminal `'closed'` state is guarded with explicit admin override logic.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated List Scrape**: Unauthenticated `list` on `/bookings` -> Denied (PII protection).
2. **Non-Admin Signed-In Read**: Signed-in user `attacker@gmail.com` (`email_verified: true`) attempting `get` or `list` on `/bookings/{id}` -> Denied.
3. **Unverified Admin Email Spoof**: User with `email: 'ceze12334@gmail.com'` and `email_verified: false` attempting `get` or `list` on `/bookings` -> Denied.
4. **Ghost / Shadow Field on Create**: Public `create` with extra field `isAdmin: true` or `verified: true` -> Denied (`hasOnly` rejects).
5. **Status Escalation on Create**: Public `create` setting `status: 'closed'` or `status: 'contacted'` instead of `'new'` -> Denied.
6. **Client-Spoofed Timestamp on Create**: Public `create` passing a custom past/future `createdAt` instead of `request.time` -> Denied.
7. **ID Poisoning**: Public `create` with `bookingId` of 1,500 characters or containing special symbols (`bad$id!`) -> Denied (`isValidId` rejects).
8. **Denial-of-Wallet Oversized Message**: Public `create` with `message` exceeding 3,000 characters (e.g., 500KB string) -> Denied.
9. **Invalid Email Format Injection**: Public `create` with `email: "not-an-email"` -> Denied by regex guard.
10. **Invalid WebsiteType Enum**: Public `create` with `websiteType: "Hacked Type"` -> Denied.
11. **Public Update Attempt**: Non-admin attempting to `update` `status` on `/bookings/{id}` -> Denied.
12. **Admin Ghost Field / Immutable Field Tamper**: Even an admin trying to mutate `createdAt` or inject an unknown field on `update` -> Denied by `affectedKeys().hasOnly(['status', 'updatedAt'])` and `isValidBooking(incoming())`.
