# My Pawsome Pal — Product Specification

## Product promise
Every eligible customer account includes one free, personalised virtual pet companion. The companion is a friendly feature, not a paid requirement for using the competition website.

## Customer journey
1. During account setup, the customer chooses a supported animal, enters a pet name and selects a personality.
2. The companion appears on the customer's account home and greets them by name.
3. Customers can interact through free daily treats, play and affection.
4. When a competition win has been verified and associated with the customer's account, the companion celebrates on the account page.
5. The companion remains happy and welcoming if the customer is inactive. No hunger, illness, decay, streak pressure or punishment mechanics.

## Initial animal and personality set
- Animals: dog, cat, rabbit and guinea pig.
- Personalities: cheeky, cuddly, playful and sleepy.
- Keep the experience accessible, lightweight and usable on mobile, with reduced-motion support and text alternatives.

## Verified win celebration
- Trigger only from a server-side verified winner record.
- Match the winner to the authenticated customer account; never trust a browser-supplied win flag.
- Avoid exposing another customer's identity or prize details.
- Make the celebration dismissible and available as a small account notification if the customer is not online at the time.

## Feed a Friend (future, optional)
- Free daily care remains available to everyone.
- Paid virtual food is a separate optional contribution and must never buy competition entries, improve odds or affect eligibility.
- Do not launch until the payment provider has approved the business model in writing and legal/accounting review is complete.
- Show the exact contribution amount and explain processing fees, refunds and the amount actually transferred to Paw Fund.
- Keep gross payments, fees, refunds, net amount due and actual transfers separately reconciled.
- Do not describe virtual food as physically feeding an animal.
- Do not call the Paw Fund a registered charity or imply tax deductibility unless that status is established.

## Technical dependencies and launch gates
1. Secure adult customer accounts: registration, login/logout, password hashing, secure sessions, CSRF protections, rate limiting, email verification and password reset.
2. Customer profile and pet tables in D1, keyed to an authenticated customer ID with ownership checks.
3. Server-side pet profile APIs with validation and abuse protection.
4. Responsive companion UI and animation assets, including reduced-motion support.
5. Verified competition winner event integration and account notification.
6. Privacy notice, retention/deletion controls, accessibility review and security testing.
7. If Feed a Friend is approved: provider integration, donation ledger, refund handling, reconciliation and evidence of actual Paw Fund transfers.

## Current status (13 December 2026)
The private admin contains a design preview and this implementation roadmap. It is not a customer account feature yet. Customer registration/login, persistent customer pet profiles, verified win notifications and paid Feed a Friend checkout are not live. The public site must remain in setup mode until all relevant launch gates have been completed and tested.
