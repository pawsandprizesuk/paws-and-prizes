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

A Resend sending adapter and verification/password-reset templates are present in development, but no API key, verified sender domain or delivery configuration has been set up or tested. Therefore:
- Configure a restricted Resend API key and a sender on the verified Paws & Prizes domain only after the business email/domain is ready.
- Add a durable outbox with unique idempotency keys, bounded retry/backoff, delivery status, provider message ID, attempt count and safe failure reason.
- Do not claim verification, password reset or transactional email works end-to-end until credentials are configured as secrets, the sending domain is verified, and delivery/bounce/retry/provider-outage tests pass.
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


## 8. Fictional-money testing — required before live checkout

The private family-testing journey must include a clearly labelled **PRACTICE MODE** with fictional funds. This is a core test capability, not an optional later enhancement.

- Continue using the existing isolated practice tables: `test_members`, `test_sessions`, `test_wallet_accounts`, `test_wallet_ledger`, `test_orders`, `test_order_items` and `test_order_tickets`.
- The current practice registration flow issues £100 of fictional opening credit. Show this as **£100.00 practice credit — no cash value** and make the practice-mode label visible anywhere the balance or checkout appears.
- Practice users can browse eligible test competitions, add practice tickets to an order, spend fictional credit, receive randomly allocated practice ticket numbers and view their practice order history.
- Practice purchases must exercise the same customer-facing journey and validation rules as closely as practical, while using test-only order, wallet, ticket and finance records.
- Test credit must never be withdrawable, transferable, redeemable, refundable as cash, paid out, or represented as money held by the business.
- Add an owner-only control to reset or top up fictional test balances, with an audit record. Never let a customer submit their own top-up request and have it automatically credited.
- Make it possible to test insufficient funds, cancelled/failed practice orders, repeat submissions, duplicate requests, sold-out competitions, and ticket-allocation conflicts.
- Practice transactions must not affect live customer accounts, live competitions' sold counts, live ticket pools, payment provider accounts, business revenue, prize reserves, tax calculations or Paw Fund.
- Use explicit labels in every screen, API response and admin report: `PRACTICE`, `FICTIONAL CREDIT`, `NO CASH VALUE`.
- Add automated isolation tests proving that a practice purchase changes only `test_*` tables and cannot create or update a live customer order, payment attempt, live wallet or live ticket.
- The simulator's automated pretend customers and manually invited family testers must remain distinguishable in admin reporting, but both must use fictional funds and isolated test records.

The live customer account journey must not silently switch into practice mode. Test and live identities use separate endpoints, cookies, tables and server-side permissions. No browser toggle may grant access to live or practice data.

## 9. Test completion criteria

Before the customer journey is considered rehearsed, complete end-to-end practice runs for:
1. New invited tester registration and login.
2. Practice balance display and owner-only credit reset/top-up.
3. Successful purchase with fictional credit and allocated practice ticket numbers.
4. Insufficient balance and safe failure without a partial debit.
5. Duplicate/retried checkout without duplicate orders or charges.
6. Competition becoming unavailable or sold out during checkout.
7. Order history and admin practice activity reporting.
8. Confirmation that no live customer, order, payment, ticket, revenue or prize record changed.


## 10. Transactional email implementation decision — Resend

Resend is the first provider adapter for customer verification and password-reset messages. The Worker uses the REST API directly; no SDK or extra runtime dependency is required.

- Use a dedicated **Sending access** API key, restricted to the verified Paws & Prizes sending domain where the provider permits it. Do not use a full-access key.
- Store the key only as the Cloudflare Worker secret `RESEND_API_KEY`. Never commit it to GitHub, browser code, logs, or D1.
- Configure `CUSTOMER_EMAIL_FROM` as a sender address on the verified domain and `PUBLIC_SITE_URL` as the canonical HTTPS customer-facing site origin.
- Verify the sending domain and its required DNS records before enabling registration or password recovery.
- The free Resend plan currently advertises 3,000 emails per month with a 100-email daily limit; check the provider's live pricing and sending limits before launch.
- Verification and password-reset emails use distinct templates and idempotency keys. The API adapter fails closed if its key or sender is missing and never exposes provider error bodies to customers.
- Do not enable live registration until the Worker secrets, verified domain, actual delivery, expiry, replay, bounce and provider-outage behaviour have been tested.
- Resend is an email delivery provider only. It does not replace the Paws & Prizes customer database, consent records, privacy processes or security controls.


## 11. Live customer authentication implementation status — 28 December 2026

The first isolated live-authentication API milestone is now implemented on the development branch:

- `POST /api/customer/register` creates a live customer in `pending_email` status only, captures the approved terms/privacy version identifiers and 18+ confirmation, and sends an email-verification link through the Resend adapter.
- `POST /api/customer/verify-email` consumes a hashed, single-use, 24-hour token and activates the account only once.
- `POST /api/customer/verification/resend` safely replaces outstanding verification tokens and uses generic responses to reduce account enumeration.
- `POST /api/customer/login`, `POST /api/customer/logout` and `GET /api/customer/me` use a separate customer cookie and hashed server-side session tokens.
- `POST /api/customer/password/forgot` sends a generic-response reset message to active accounts; `POST /api/customer/password/reset` consumes a single-use one-hour token, updates the password hash and revokes all existing sessions.
- Live passwords use a dedicated PBKDF2-HMAC-SHA-256 policy with 310,000 iterations. Authentication writes require a same-origin request and use endpoint-specific rate-limit buckets keyed with HMAC using the existing Worker session secret; raw source IPs are not stored, and expired buckets are removed hourly.
- Live customer routes are isolated from all `test_*` tables and do not create a wallet, order, payment, ticket or prize record.

Registration is deliberately disabled unless the owner explicitly sets `CUSTOMER_REGISTRATION_ENABLED=true` **and** records `CUSTOMER_POLICIES_APPROVED=true` only after final terms/privacy review. It also fails closed unless these Cloudflare Worker settings are present and valid:

- Secret: `RESEND_API_KEY` — a restricted Resend sending key.
- Variable: `CUSTOMER_EMAIL_FROM` — a sender on the verified Paws & Prizes domain.
- Variable: `PUBLIC_SITE_URL` — the canonical HTTPS website origin.
- Variable: `CUSTOMER_TERMS_VERSION` — the exact published terms version displayed at registration.
- Variable: `CUSTOMER_PRIVACY_VERSION` — the exact published privacy notice version displayed at registration.
- Variable: `CUSTOMER_POLICIES_APPROVED` — owner-controlled approval switch; leave false until legal/privacy review is complete.

Separate customer-facing registration, sign-in, email verification, password-reset and profile pages have now been added. They are not linked into the public navigation and registration remains disabled by default. Emails currently use a direct Resend API call; a durable outbox with automatic retry/backoff is still outstanding, and no real delivery has been tested. **Still outstanding:** live checkout that creates customer-linked orders, a durable email outbox with retry/backoff, and complete browser/D1/provider end-to-end tests. The customer account now has a read-only, owner-scoped order-history view, but it will remain empty until trusted checkout finalisation creates linked live orders. The privacy-request UI and admin workflow are implemented as a limited tracking process; the export is not a complete subject access response, and correction, erasure, restriction and portability still require manual handling as described in section 12. No customer registration is enabled by default. Public competition sales, real payments and the overall launch gate remain disabled.


## 12. Customer privacy request workflow — 28 December 2026

The first privacy-request workflow is now implemented on the development branch:

- Signed-in customers can submit an access, rectification, erasure, restriction, portability or objection request from `customer-account.html`.
- Optional customer details are length-limited. Requests are stored against the authenticated customer ID; customers can only view their own latest 25 requests.
- The customer account shows request status and any customer-visible response. It does not expose internal staff notes.
- Manual Admin has a dedicated **Customer privacy requests** panel. It displays the customer identity, request type, customer-supplied details, status, customer-visible response and private staff notes.
- An admin can move a request through received, in review, awaiting customer, completed or declined. Completing a request records a completion timestamp.
- Manual Admin can download an audited JSON export of the customer identity profile and privacy-request history for an access/portability review. It excludes password hashes, salts, sessions and one-time tokens, and clearly lists which linked data is not yet included.
- Admin updates are written to the existing activity log. The admin endpoint uses the existing admin session protection.
- Private staff notes and customer-visible responses are stored separately. Customer responses appear in the account when the customer signs in again; this milestone does not send a separate notification email.
- Request history is bounded (25 per customer and 100 in the admin queue).

**Important handling rule:** an erasure request is not an automatic delete button. The business must check legal, tax, payment, fraud-prevention and dispute-retention requirements, record the decision, and erase or anonymise only what it is lawful and appropriate to remove. This workflow records and tracks requests and provides a limited identity-data export; it does not yet perform corrections, erasure, restriction or portability automatically. The export is not yet a complete subject access response because customer purchases, tickets, payment records, support messages and marketing preferences are not linked to the live customer identity system. A documented identity-check and response-time procedure, full DSAR export, verified erasure process and privacy review remain launch requirements.

The new request fields are added through a guarded schema migration so an existing D1 table can be upgraded without creating another database. The workflow remains behind the existing live customer sign-in; customer registration and public launch remain disabled.


## 13. Customer order-history foundation — 28 December 2026

A read-only customer order-history foundation is now implemented on the development branch:

- The existing `customer_orders` table has a nullable `customer_id` foreign key to the live `customers` table and a customer/date index. This is an in-place schema change; no new database is created.
- Existing manually entered admin order records remain unlinked. The system does **not** attach an order to an account by matching email addresses.
- `GET /api/customer/orders` requires a valid live customer session and returns at most 50 rows filtered by that authenticated customer's ID.
- The response deliberately excludes payment references and private admin notes. It returns only the order reference, competition ID, amount in pence, currency, ticket quantity, safe order/payment statuses and timestamps.
- `customer-account.html` displays those linked records and provides a clear empty state. It explicitly says ticket numbers are not available yet. Practice orders remain in the separate practice account and never appear in live customer order history.
- The existing `competition_entries` register is not yet linked to live customer IDs or normalized order items, so this milestone does not expose actual allocated ticket numbers.
- The customer authentication module is read-only for orders. It cannot create, update, cancel, refund or mark an order as paid.

**Critical next dependency:** no live checkout or signed payment-webhook finalisation currently creates customer-linked orders. The history will therefore remain empty. In a later checkout build, the customer ID must be taken from the authenticated server-side order creation/session and carried through trusted payment reconciliation. Never accept a customer ID from browser-supplied payment data, infer ownership from email, or link practice orders to live accounts. Order/payment status must continue to be changed only by trusted server-side reconciliation.

This is not a completed checkout, payment, ticket allocation or customer purchase feature. Registration, real payments and public launch remain disabled.
