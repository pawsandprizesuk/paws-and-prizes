# Paws & Prizes UK — Business Plan & Master Launch Checklist

**Working document / owner control plan**  
**Status:** Pre-launch development. This is an operational plan, not legal, tax, accounting, or payment-provider advice.  
**Purpose:** Build a reliable, mobile-first UK pet prize-competition business that can be run by one owner without repetitive manual administration.

## 1. Business overview

### Mission
Paws & Prizes UK will offer entertaining, transparent prize competitions for pet lovers, while supporting animal welfare through the Paw Fund. The customer experience should feel friendly, trustworthy, accessible and pet-centred.

### Core proposition
- Clearly presented prize competitions with transparent terms, entry limits, closing arrangements and winner-selection information.
- A straightforward customer account and entry journey.
- A saved pet companion in each customer's account, with species, name, personality and friendly reactions.
- A visible Paw Fund mission, with clear eligibility and application status.
- A secure owner-only admin dashboard that automates routine work and highlights exceptions.

### Initial audience
UK pet owners, animal lovers, prize-competition fans and people who support animal welfare. Initial marketing should focus on trust, clarity, community and the pet-welfare mission rather than pressure to spend.

### Revenue model and assumptions
- Paid entries may be offered only after the exact competition structure and free-entry route have been reviewed and approved.
- Ticket prices, ticket quantities, prize costs, payment fees, marketing spend, refunds, chargebacks, tax and reserves must be modelled per competition.
- Do not treat ticket turnover, pending payments, internal allocations or estimated profit as cleared cash or distributable profit.
- No financial forecast should be treated as a promise. Complete a cash-flow and break-even model before launch.

### Paw Fund
The current working intention is to allocate 5% of profit to the Paw Fund. The precise calculation basis, timing, governance, eligibility, evidence and public wording must be confirmed with an accountant/legal adviser. Dashboard allocations are records only; they do not move money between bank accounts.

## 2. Product and platform scope

### Public website
- Mobile-first responsive design, accessible navigation and clear competition pages.
- Coming-soon/setup mode by default; owner-controlled launch and maintenance mode.
- About, contact, FAQ, competition rules, free-entry instructions, privacy, cookies, terms, complaints and responsible-play information.
- Competition listings, individual competition pages, prize descriptions, entry limits, closing details and status.
- Customer registration, email verification, login, account recovery and account dashboard.
- Customer order history, ticket numbers, receipts, notifications and support route.
- Customer pet companion: saved species/name, species-appropriate personality, speech bubbles and lightweight animations.
- Paw Fund explanation and application route, with applications closed until the owner opens them.
- Search-engine basics, analytics/privacy controls and social sharing metadata.

### Competition and entry engine
- Competition creation, draft preview, validation and owner-approved publishing.
- Hosted checkout from a payment provider that has approved this exact business model in writing.
- Signed payment webhooks, duplicate-event protection and immutable payment/event records.
- Ticket allocation only after verified successful payment, or after a valid free-entry route has been accepted.
- Atomic allocation, unique ticket numbers, capacity protection and idempotent retries.
- Refund/chargeback handling that reverses or voids eligible entries according to reviewed rules.
- Live progress derived from eligible entries, not manually typed totals.
- Draw eligibility checks, reproducible records, audit trail and winner workflow.
- Clear handling for minimum-entry conditions, extensions, cancellations and unavailable prizes.

### Owner admin
- One-tap navigation designed for phone use.
- Business overview with clearly labelled estimated, recorded, pending and reconciled figures.
- Competition manager, customers/orders, tickets/winners, refunds, payouts, finance, Paw Fund, website editor, reports and activity.
- Business Plan & Launch HQ with task owners, evidence/notes, dependencies and readiness status.
- Exception queue for failed payments, webhook problems, duplicate events, refund disputes, customer complaints, delivery issues and data mismatches.
- Approval gates for decisions involving money, legal terms, publishing, draw outcomes or customer protection.
- Daily/weekly summaries and exportable records.

## 3. Automation principles

1. A verified event updates all dependent records once; the owner must not re-enter the same sale in several places.
2. Every event handler must be idempotent and safely retryable.
3. The payment provider is authoritative for payment status; the ticket register is authoritative for issued entries; bank settlement records are authoritative for cleared receipts.
4. Sales, refunds, chargebacks, provider fees, settlements, tax reserves and Paw Fund allocations must remain distinguishable.
5. Automation can prepare and route decisions, but must not silently approve disputed refunds, transfer money, change rules, publish competitions or override customer protections.
6. Log important changes with timestamp, actor, source and reference.
7. Fail safely: if a payment cannot be verified, issue no paid tickets and create an admin exception.

## 4. Master pre-launch checklist

Use these as workstreams. A task is not complete merely because a box is ticked; attach evidence or a note where appropriate. Items requiring independent approval remain outstanding until that approval is obtained.

### A. Business identity and administration
- [ ] Decide legal trading structure with suitable professional guidance.
- [ ] Choose and register the business name/entity as appropriate.
- [ ] Check business-name and trademark conflicts.
- [ ] Confirm registered/business address and service address arrangements.
- [ ] Open a dedicated business bank account if appropriate to the chosen structure.
- [ ] Set up bookkeeping, chart of accounts and document retention.
- [ ] Confirm tax registrations, reporting dates and record-keeping obligations.
- [ ] Confirm VAT position and whether/when registration is required.
- [ ] Confirm insurance needs (public liability, professional/cyber, employers' liability if applicable).
- [ ] Create a supplier and professional-adviser register.
- [ ] Set up secure business email and domain ownership.
- [ ] Create a password manager, MFA and recovery process.
- [ ] Document who can access admin and how access is revoked.

### B. Legal, regulatory and consumer compliance — professional review required
- [ ] Obtain written legal review of the exact prize-competition model and whether it is lawful as structured.
- [ ] Review paid-entry/free-entry mechanics, equal treatment and route prominence/convenience.
- [ ] Confirm skill-question design if relying on a skill competition; do not assume a simple question is sufficient.
- [ ] Review competition terms, eligibility, age restrictions, entry limits and closing rules.
- [ ] Review prize descriptions, availability, substitutions, delivery and geographical restrictions.
- [ ] Review minimum-entry thresholds, extensions, cancellations and refunds.
- [ ] Review draw method, randomness, audit evidence, publication of results and dispute handling.
- [ ] Review advertising claims, influencer/affiliate arrangements and promotional wording.
- [ ] Review consumer cancellation/refund rights and complaint handling.
- [ ] Review UK GDPR and Data Protection Act responsibilities, lawful bases and privacy notices.
- [ ] Determine whether ICO registration/data-protection fee is required.
- [ ] Review cookie consent, analytics and marketing tracking.
- [ ] Review email/SMS marketing consent and unsubscribe processes.
- [ ] Review accessibility obligations and customer-facing disclosures.
- [ ] Review responsible-play/customer-protection measures and escalation process.
- [ ] Confirm whether any Gambling Commission or other permissions/notifications apply; obtain advice rather than assuming.
- [ ] Keep written records of professional advice and approved final documents.

### C. Payments, banking and finance
- [ ] Identify specialist payment acquirers that assess prize-competition businesses.
- [ ] Obtain written approval for the exact business model, free-entry route and prize mechanics before integration.
- [ ] Confirm prohibited/restricted activity terms, reserves, payout timing, chargeback fees and termination rights.
- [ ] Choose hosted checkout; never store raw card details in this Worker/database.
- [ ] Configure test and live credentials securely as platform secrets, never in chat or source control.
- [ ] Implement and test webhook signature verification.
- [ ] Implement idempotent payment-event handling and payment reconciliation.
- [ ] Confirm refund, partial refund, chargeback and dispute workflows.
- [ ] Reconcile provider settlements against bank statements.
- [ ] Define accounting treatment for gross sales, fees, refunds, chargebacks and taxes.
- [ ] Define competition-level budgets, prize costs, marketing costs and break-even.
- [ ] Define cash reserves and prize-fulfilment funding policy.
- [ ] Confirm Paw Fund percentage basis and timing with adviser.
- [ ] Ensure dashboard pot allocations are not represented as actual bank transfers.
- [ ] Test finance exports and month-end close process.

### D. Brand, domain and creative assets
- [ ] Confirm final brand name, spelling and tone of voice.
- [ ] Finalise logo, icon, colour palette and typography.
- [ ] Create reusable social post, story, competition and winner announcement templates.
- [ ] Create image rights/licensing process and asset library.
- [ ] Confirm domain ownership, DNS, HTTPS and renewal settings.
- [ ] Set up branded email sending domain and SPF, DKIM and DMARC.
- [ ] Create favicon, social preview images and website metadata.
- [ ] Write brand guidelines and image-use rules.

### E. Social media and community setup
- [ ] Check availability and reserve consistent Paws & Prizes handles.
- [ ] Create Facebook Page.
- [ ] Create Instagram professional account and connect it to the correct Meta business portfolio.
- [ ] Create TikTok business/brand account if appropriate.
- [ ] Create YouTube channel for explainers and winner videos if appropriate.
- [ ] Consider Pinterest only if there is a sustainable content plan.
- [ ] Add consistent logo, cover images, bio, contact details and website link.
- [ ] Enable MFA and store recovery codes securely.
- [ ] Set page roles and restrict admin access.
- [ ] Add privacy, promotion and community rules where relevant.
- [ ] Prepare launch announcement, pinned introduction and Paw Fund explainer.
- [ ] Prepare a 30-day content calendar.
- [ ] Prepare weekly recurring content: new competitions, pet/community posts, transparent winner updates, Paw Fund updates and FAQs.
- [ ] Create response templates for comments, DMs, complaints and scam impersonation.
- [ ] Set a moderation and escalation policy.
- [ ] Confirm platform promotion rules and advertising restrictions before running ads.
- [ ] Do not claim pages are live until they are actually created and secured.

### F. Website and customer experience
- [ ] Complete responsive layouts and test on iPhone, Android, tablet and desktop.
- [ ] Test navigation, forms, validation, error states and accessibility.
- [ ] Complete public pages: About, Contact, FAQ, rules, free-entry route, privacy, cookies, terms, complaints and responsible-play information.
- [ ] Complete competition listing, details, entry limits and closing states.
- [ ] Add secure customer registration, login, email verification and account recovery.
- [ ] Add customer profile and pet companion persistence.
- [ ] Add order history, ticket display, receipts and notification preferences.
- [ ] Add customer support contact and complaint tracking.
- [ ] Add analytics only with appropriate consent/configuration.
- [ ] Add SEO titles, descriptions, canonical URLs, sitemap and robots rules.
- [ ] Test broken links, missing images, slow pages and accessibility.
- [ ] Confirm setup/maintenance mode hides paid entry and sensitive endpoints.

### G. Customer protection and safeguarding
- [ ] Confirm 18+ eligibility policy and proportionate age verification.
- [ ] Add clear spend controls and ability to set a zero limit where applicable.
- [ ] Add temporary pause and permanent self-exclusion controls as appropriate.
- [ ] Ensure self-exclusion cannot be bypassed by routine marketing.
- [ ] Add complaints, dispute and vulnerable-customer escalation procedures.
- [ ] Define response times and record-keeping.
- [ ] Add privacy/data access, correction, deletion and retention workflows.
- [ ] Test account security, session expiry, password reset and rate limiting.
- [ ] Review accessibility and plain-English content.
- [ ] Train the owner on handling sensitive customer cases.

### H. Prizes, suppliers and fulfilment
- [ ] Build a prize sourcing and supplier due-diligence process.
- [ ] Verify prize availability, condition, value and delivery costs before listing.
- [ ] Keep supplier invoices, agreements and proof of purchase.
- [ ] Confirm who pays delivery, insurance and customs where relevant.
- [ ] Create winner identity/eligibility verification process.
- [ ] Create winner contact, response deadline and escalation process.
- [ ] Create prize dispatch and proof-of-delivery records.
- [ ] Define unclaimed-prize and alternative-winner rules with legal review.
- [ ] Create a process for damaged, delayed or unavailable prizes.
- [ ] Obtain permission before publishing winner names/photos/testimonials.
- [ ] Maintain a prize fulfilment reserve and outstanding liability report.

### I. Paw Fund operations
- [ ] Confirm the fund's legal/operational description and avoid implying charitable status unless authorised.
- [ ] Confirm eligibility, evidence requirements, exclusions and award limits.
- [ ] Create application form, privacy notice and fair review criteria.
- [ ] Define decision-making and conflict-of-interest process.
- [ ] Define payment evidence and recipient verification.
- [ ] Publish transparent updates without exposing applicants' private information.
- [ ] Keep allocations separate from actual payments.
- [ ] Create periodic reporting and review process.
- [ ] Confirm whether partnership with an established charity or other structure is preferable.

### J. Security, reliability and technical operations
- [ ] Complete threat model and independent security review.
- [ ] Enforce strong admin authentication, MFA where possible and secure session handling.
- [ ] Keep secrets only in Cloudflare/GitHub secret stores as appropriate.
- [ ] Review access permissions and least privilege.
- [ ] Add rate limits, input validation, CSRF protections and safe error handling.
- [ ] Add database backup schedule and perform a restore test.
- [ ] Add monitoring/alerts for Worker errors, payment webhooks and failed jobs.
- [ ] Add audit logs for owner and automated actions.
- [ ] Test idempotency, concurrency, ticket-capacity races and duplicate webhooks.
- [ ] Test deployment rollback and maintenance mode.
- [ ] Document incident response and data breach escalation.
- [ ] Confirm data retention and secure deletion process.

### K. Testing and launch rehearsal
- [ ] Create a full test environment separate from live customer data.
- [ ] Run complete registration and email verification journey.
- [ ] Run successful, failed, cancelled and duplicate payment tests with provider sandbox.
- [ ] Confirm no tickets issue on unverified/failed payment.
- [ ] Confirm valid paid and free entries receive fair, traceable allocation.
- [ ] Test refunds and chargebacks update entries and finance correctly.
- [ ] Test sold-out, closing, minimum-entry, cancellation and extension scenarios.
- [ ] Test draw eligibility, audit record, winner notification and fulfilment.
- [ ] Test Paw Fund applications and owner review.
- [ ] Test customer support and complaint workflows.
- [ ] Test all admin tabs on mobile and desktop.
- [ ] Run accessibility, performance and security checks.
- [ ] Complete a mock launch with dummy data and reconcile every figure.
- [ ] Obtain final legal, payment-provider and accounting sign-offs.

### L. Launch and ongoing management
- [ ] Confirm every critical gate is evidenced and signed off.
- [ ] Confirm public terms and policies match the deployed software.
- [ ] Confirm payment provider live mode is authorised and tested.
- [ ] Confirm customer support cover and escalation contacts.
- [ ] Confirm first competitions, prizes and fulfilment funds are ready.
- [ ] Schedule launch content and community moderation.
- [ ] Take a final database backup and deployment snapshot.
- [ ] Use the admin launch control only after final review.
- [ ] Monitor first transactions and reconcile them manually before scaling.
- [ ] Review daily exceptions, payments, customer contacts and fulfilment.
- [ ] Review weekly performance, costs, Paw Fund and cash position.
- [ ] Review monthly tax/accounting, security, customer protection and supplier performance.

## 4A. Prize draw operator good-practice baseline (reviewed 15 December 2026)

The Government's Voluntary Code of Good Practice for Prize Draw Operators was updated on 25 November 2026. It is a voluntary code, not a substitute for the Gambling Act, consumer law, advertising rules or legal advice. Paws & Prizes should use it as a minimum operational benchmark for any Great Britain free draw that has both paid and free entry routes.

- [ ] Restrict participation to adults aged 18+ and use a reasonable age-verification process.
- [ ] Provide a clear complaints process and appropriate dispute-resolution route where needed.
- [ ] Do not accept credit-card payments above the Code's £250 per-player monthly limit; do not accept credit cards for instant-win draws if such draws are ever introduced.
- [ ] Provide suitable monthly total-spend limits across all draws, either operator-set or customer-set, with the ability to set a limit to £0.
- [ ] Provide temporary account suspension for at least six months and permanent account closure; suppress marketing during suspension. Consider a shorter pause option too.
- [ ] Monitor activity for indicators of financial or other harm and use proportionate interventions, including stopping further participation where necessary.
- [ ] Signpost suitable support services and responsible-participation information.
- [ ] Allow an appropriate period between opening and concluding each draw.
- [ ] Do not allow instant-win draws to become the majority of competitions if instant wins are ever offered.
- [ ] Make all draw mechanics and prize allocation clear, including the use of chance and the mechanism used.
- [ ] Use an independently supervised draw or a verifiably random, auditable computer process.
- [ ] Explain maximum entry numbers and other useful odds information before entry where possible.
- [ ] Make free-entry routes prominent before purchase, equally visible and genuinely no more expensive or less convenient; allow enough time for postal entries to arrive and be processed.
- [ ] Award the advertised prize promptly; do not reduce the prize, extend the closing date or cancel solely because sales are low.
- [ ] Explain Paw Fund/charitable contributions accurately, including calculation and timing; do not imply registered charity status without authority.
- [ ] Review all marketing against CAP/BCAP requirements and avoid suggesting participation is a solution to financial problems or a route to financial security.

**Geographical scope:** The Government Code described above focuses on Great Britain. Northern Ireland has a separate legal framework. If Paws & Prizes intends to accept entries from Northern Ireland, obtain specific legal advice on that territory before enabling it. A Great Britain compliance review must not be treated as automatic UK-wide approval.

**Primary references (checked 15 December 2026):**
- Government Voluntary Code: https://www.gov.uk/government/publications/voluntary-code-of-good-practice-for-prize-draw-operators/voluntary-code-of-good-practice-for-prize-draw-operators
- Gambling Commission — Free draws and prize competitions: https://www.gamblingcommission.gov.uk/public-and-players/guide/page/free-draws-and-prize-competitions/
- ASA/CAP — Free entry routes: https://www.asa.org.uk/advice-online/promotional-marketing-free-entry-routes.html
- ASA/CAP — Promotions and competitions: https://www.asa.org.uk/topic/Promotions_and_competitions.html
- ICO — Cookies and similar technologies: https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/cookies-and-similar-technologies/

## 4B. Competitor benchmark — Jammy and Chaotic (reviewed 15 December 2026)

This is a functional benchmark only. Paws & Prizes must use original wording, original artwork and a model approved for its own circumstances. Competitor terms are not legal precedent or proof that the same mechanic is suitable for Paws & Prizes.

### Features worth learning from

- **Clear promoter identity:** display the legal promoter name, company number where applicable, registered office/contact route and the customer-facing trading name.
- **One complete rule set:** publish general terms plus competition-specific rules showing prize details, ticket price, total entries, per-person limits, opening/closing times, eligibility, free-entry route and draw method.
- **Account and eligibility controls:** require an account, 18+ eligibility, duplicate-account controls and proportionate winner identity/age checks.
- **Free-entry operations:** publish simple instructions, use ordinary post where applicable, require the details needed to match the entry to an account, timestamp receipt, validate and allocate entries into the same pool as paid entries.
- **Draw transparency:** explain the selection method, preserve an entry snapshot and audit trail, publish the result appropriately and make prize fulfilment evidence available.
- **Winner service:** explain how winners are contacted, the verification needed, how cash or physical prizes are delivered, expected timeframes and what happens if a winner cannot be reached.
- **Customer service:** provide clear support and complaints routes, and a process for investigating payment, entry and draw disputes.
- **Wallet clarity:** if Paws & Prizes later offers a wallet, explain promotional credit separately from cash funds, make checkout use optional as designed, and publish clear rules for refunds, withdrawals, prize credits and account closure.
- **Fairness and trust:** make it clear that paid and valid free entries have equal chances and that the advertised prize will be awarded under the published rules.

### Decisions for Paws & Prizes

- Start with straightforward main prize draws; do not add instant-win mechanics to the initial launch scope.
- Keep the user's preferred spin-to-reveal experience as a presentation feature only if it does not affect allocation, odds or the random outcome.
- Do not copy another operator's postal-entry ticket multipliers, entry cut-offs, wallet rules, account sanctions, prize substitutions or winner publicity clauses without legal review.
- Do not rely on competitor wording to justify changing draw dates, cancelling a draw, reducing a prize or withholding an award.
- Build our own terms and policies around our actual product, free-entry route, payment provider, wallet design and customer protections.

### Public competitor references reviewed

- Jammy — Terms & Conditions: https://www.jammy.co.uk/terms-conditions/
- Chaotic — Competition Terms & Conditions: https://chaotic.co.uk/terms-conditions
- Chaotic — Fairness & Transparency: https://chaotic.co.uk/Fairness-Transparency

## 5. Social media content pillars

1. **Paws & Prizes:** brand introduction, how it works, FAQs and behind-the-scenes building.
2. **Pets first:** light-hearted pet photos/stories, community prompts and pet celebrations.
3. **Competitions:** clear prize details, dates, entry limits, rules and free-entry information.
4. **Winners:** verified winner announcements and proof of fulfilment, with consent.
5. **Paw Fund:** mission, application windows, criteria and transparent updates.
6. **Trust and transparency:** draw process, fairness, customer protection and how funds are handled.

Suggested cadence to start sustainably: 3–4 feed posts per week, short stories on active days, and one weekly community/Paw Fund update. Avoid paid advertising until platform policies and legal wording have been reviewed.

## 6. Owner weekly rhythm

- **Daily (10–15 minutes):** review exception queue, payment/webhook alerts, customer support and any urgent fulfilment.
- **Twice weekly:** review competition performance, content schedule and supplier/prize status.
- **Weekly:** reconcile provider settlements, review refunds/chargebacks, review Paw Fund records and publish approved updates.
- **Monthly:** bookkeeping/tax pack, access/security review, backups/restore spot-check, customer-protection review and business-plan update.

The aim is for the platform to do routine recording and reminders automatically. The owner retains decisions involving legal judgement, customer disputes, money movement, prize substitutions and public communications.

## 7. Launch gates

The site must remain in setup mode until all critical gates are complete and evidenced:
- legal review of the exact competition model and published terms;
- business/tax/banking arrangements confirmed;
- written payment-provider approval and successful end-to-end tests;
- verified email sending and customer communication tests;
- age, eligibility, responsible-play and complaint processes tested;
- privacy, cookies and data-protection arrangements reviewed;
- ticket allocation, free-entry parity, draw audit and winner fulfilment tested;
- security, backup, monitoring and incident response checked;
- owner has reviewed the final public site and accepts responsibility for launch.

**Important:** A dashboard checkbox is an owner record, not proof of independent approval. Never use the checklist to bypass legal advice, provider approval or a failed technical test.
