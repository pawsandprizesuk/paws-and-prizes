# Paws & Prizes — Real Customer Accounts & Identity Specification

**Status:** Build specification for the live customer identity journey. Not evidence that the journey is implemented, security-certified or ready for launch.

## 1. Non-negotiable environment boundary

- Private family/practice accounts remain in `test_members`, `test_sessions`, `test_wallet_accounts`, `test_orders`, `test_order_items` and `test_order_tickets`.
- Real customers use separate live identity tables. No live endpoint may authenticate a `test_members` record, and no practice endpoint may authenticate a live customer.
- Do not copy, promote or convert practice customers, practice orders, fictional balances, tickets or winners into live records.
- Keep the existing single D1 database binding for now; enforce separation through distinct tables, server-side route guards and explicit environment checks. Do not create another database just for this feature without a demonstrated need.
- Public launch remains locked. A working registration form is not permission to accept real entries or money.

## 2. Live customer records

Create a dedicated live identity model, separate from admin identities and private testers.

### `customers`
- Internal integer ID.
- Normalised unique email address.
- Display name.
- Password hash and per-account salt (never plaintext).
- Account status: `pending_email`, `active`, `suspended`, or `closed`.
- Email verification timestamp.
- 18+ confirmation timestamp and the version of the age statement shown.
- Created, updated and last-login timestamps.
- Optional privacy/terms version acceptance evidence where legally appropriate.

### `customer_sessions`
- Hashed opaque session token (never store the raw cookie token).
- Customer ID, expiry, creation and last-used timestamps.
- Revocation timestamp/reason.
- Indexes for customer and expiry; expired/revoked sessions are rejected server-side.

### `customer_email_tokens`
- Hashed, single-use, time-limited verification token.
- Customer ID, expiry, used/revoked timestamps and creation timestamp.
- Never expose token hashes in the browser or logs.

### `customer_password_reset_tokens`
- Hashed, single-use, time-limited reset token.
- Customer ID, expiry, used/revoked timestamps and creation timestamp.
- Password reset revokes all existing customer sessions.

### `customer_privacy_requests` (only if the operational workflow is implemented)
- Customer ID, request type, status, received/completed timestamps and restricted staff notes.
- Do not imply an automated deletion has completed while legal/financial retention obligations remain unresolved.

## 3. Customer journey and endpoints

1. Registration validates name, email, password length, age confirmation and consent/version evidence.
2. Registration creates a `pending_email` customer. It does not create a wallet, order, ticket or payment.
3. A verification message is queued through a provider-neutral transactional-email adapter. The account becomes active only after the single-use verification token is validated.
4. Login accepts active verified accounts only. Use generic failure wording to reduce account enumeration.
5. Session cookies are Secure, HttpOnly and SameSite; only a hash of the random token is stored. Rotate after authentication and revoke on logout, password reset or account suspension.
6. Account page displays the signed-in customer's own profile and order history only. Every query is scoped server-side by the authenticated customer ID.
7. Password reset uses a short-lived, single-use token and revokes all existing sessions.
8. Account closure and privacy requests use a controlled workflow that preserves records where legal, tax, payment, fraud-prevention or dispute obligations require retention.

Proposed route family:
- `POST /api/customer/register`
- `POST /api/customer/verify-email`
- `POST /api/customer/login`
- `POST /api/customer/logout`
- `GET /api/customer/me`
- `POST /api/customer/password/forgot`
- `POST /api/customer/password/reset`
- `GET /api/customer/orders`

All routes require rate limits appropriate to the operation, strict request validation, safe error responses and security logging without passwords, raw tokens or sensitive payment data.

## 4. Transaction and account boundaries

- Customer registration must not create a live wallet or accept a payment.
- The existing `customer_orders` table is currently an admin-maintained record; it is not a completed customer checkout system.
- Before customer orders are exposed, add a stable customer relationship and ensure customers can only read their own records.
- Order status and paid status must be changed only by trusted server-side payment reconciliation, never by a browser redirect or customer request.
- Payment provider checkout, signed webhook verification, ticket reservation/allocation, refunds, withdrawals and prize payouts are separate later stages.
- Never store card number, CVV or bank login details.

## 5. Transactional email boundary

No email provider/domain configuration has been selected or verified yet. Therefore:
- Build templates and a provider-neutral sending interface.
- Queue messages with unique idempotency keys and bounded retry behaviour.
- Keep delivery status, provider message ID, attempt count and safe failure reason.
- Do not claim verification, password reset or transactional email works end-to-end until a provider is selected, credentials are configured as secrets, sending domain is verified, and delivery/bounce/retry tests pass.
- Never place a verification token in logs or admin activity descriptions.

## 6. Required security tests

- Duplicate and case-variant email registration.
- Invalid/expired/replayed verification tokens.
- Unverified, suspended and closed account login rejection.
- Password hashing and reset; no plaintext password/token storage.
- Session fixation resistance, rotation, expiry and revocation.
- Logout invalidates the server-side session.
- Customer A cannot read or alter Customer B's profile, orders or requests by changing an ID.
- CSRF protections for state-changing cookie-authenticated requests.
- Rate limits and generic login/forgot-password responses.
- Practice account cannot authenticate on live customer routes and vice versa.
- Customer registration cannot create practice credit, live wallet balance, order, ticket or payment attempt.
- Email provider outage leaves registration pending and safely retryable.
- Database migration is repeatable and does not modify existing test-member data.

## 7. Release gates

The identity journey is not complete until the UI, API, schema, email delivery, account recovery, access-control tests and privacy workflows are integrated and tested together. It is not launch-ready until independent security review, legal/privacy review and owner sign-off are recorded.

The current `PLATFORM_LAUNCH_READY = false` gate must remain unchanged until every required launch gate is evidenced and approved.
