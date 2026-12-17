# Paws & Prizes — Competition Creative Studio and Main Draw Workflow

Status: implementation specification staged on feature/competition-creative-studio-main-draw. This file is not a deployed feature.

## Product outcome

Build a mobile-first creative studio inside Bot HQ's competition workflow. The owner can create a distinctive competition from one place: concept, artwork, layout, game mechanics, preview, approval, and demo publication. Every competition retains its own editable creative package.

The same competition lifecycle must be rehearsable in the isolated demo business before live services are enabled.

## 1. Competition Creative Studio

### Entry points
- Add a Creative Studio step to the Bot HQ competition proposal/review flow.
- Add an Edit Creative Package action to each saved competition.
- Keep Manual Admin and Bot HQ as distinct working areas; the studio belongs to Bot HQ's competition workflow.
- Optimise all controls for an iPhone screen.

### Creation workflow
1. Owner or Competition Planner starts a competition brief.
2. AI proposes several distinct concepts from the verified competition facts and owner's prompt.
3. Owner selects a concept and can edit the title, description, visual direction and layout.
4. Generate or upload artwork; show multiple previews; allow retry and prompt refinement.
5. Compose the competition card/detail-page layout and promotional variants.
6. If a game mechanic is selected, create the actual playable interaction, answer/solution data, validation rules and accessibility fallback—not merely a picture that resembles a game.
7. Preview the customer-facing competition at phone width.
8. Save the creative package against that competition.
9. Send the complete proposal to owner approval. Nothing is published by generation or saving.

### Supported creative types
- Photographic prize hero and pet imagery.
- Hidden-object/find-the-paw/find-the-puppy games.
- Spot-the-difference, visual puzzles and treasure-hunt concepts.
- Illustrated and themed competition artwork.
- Competition card, detail-page hero, banners, social post/story/reel thumbnails.
- Titles, short descriptions, prize badges/icons, colour and typography direction, accessibility text.
- Reusable brand assets and an owner-managed image library.

### Data model requirements
Persist a versioned creative package per competition, including:
- competition key and creative package version;
- source prompt and AI-generated concept options;
- chosen concept, design settings and layout definition;
- generated/uploaded asset references, ownership/source and alt text;
- asset usage slots and crop/aspect-ratio variants;
- game type, playable configuration, correct solution, validation and accessibility settings where applicable;
- preview version, approval state, approving owner and timestamp;
- created/updated timestamps and audit events.

Never store only a temporary browser blob or an expiring generation URL. Use durable storage and validate file type, dimensions, size and ownership. Do not overwrite a published creative version silently; preserve the approved version and create a new revision for review.

### AI provider and cost boundary
- Provider integration must be server-side; never expose provider secrets in browser code.
- No image generation request is sent until an owner action explicitly requests it.
- Show provider, estimated/known cost and remaining configured allowance before paid generation.
- Fail closed when no provider credential or budget limit is configured; retain prompt drafting, layout tools and manual upload as available alternatives.
- Do not assume ChatGPT image generation is automatically available to the website. Any external API may incur usage charges; no paid provider is to be enabled without the owner's explicit approval.
- Keep generated assets clearly identified as AI-generated in internal records. Check usage rights and avoid unsupported claims or deceptive imagery.

## 2. Competition lifecycle and main draw

A competition may have instant-win prizes, a main draw, both, or neither, as explicitly configured in its approved rules.

### Main-draw configuration
Persist:
- main_draw_enabled;
- number and description/value of main-draw prizes;
- prize order/rank;
- scheduled/trigger condition and closing date;
- eligibility rules and any excluded/void/refunded entries;
- approved draw procedure/version;
- owner approval state.

Do not infer that every competition has a main draw. The owner must be able to configure it and preview the customer-facing wording.

### Closing and reconciliation
When a demo competition reaches its configured close condition:
1. Stop new demo entries and record the close event/time.
2. Reconcile orders, refunds/voids, ticket allocation, unique ticket numbers, ticket cap and eligible entries.
3. Exclude invalid, refunded, void or otherwise ineligible entries under the approved demo rules.
4. Produce a draw-readiness report with discrepancies and block the draw if anything does not reconcile.
5. If main_draw_enabled is false, complete the competition using its approved alternative workflow.
6. If main_draw_enabled is true, create a pending demo draw for owner review or an explicitly configured simulated auto-draw scenario. Never silently invent a draw.

### Draw integrity and evidence
For each main draw, record:
- immutable eligible-entry snapshot and count;
- canonical snapshot hash;
- competition and rules version;
- draw method/algorithm version and secure randomness source;
- draw timestamp, simulation timestamp and operator/approval;
- selected ticket(s), prize rank and winner record;
- idempotency key and event history.

Select multiple winners without replacement when multiple main-draw prizes are configured. Prevent duplicate draws and edits to the entry snapshot after the draw. A retry must return the existing result, not run a second draw. If the draw is blocked or fails, preserve the evidence and show the reason.

### Winner and fulfilment workflow
Track each winner independently through:
- selected (demo);
- identity/age/eligibility verification pending;
- verified or issue to resolve;
- contact draft/owner approval;
- notified in the mock customer system;
- claim pending/claimed/unclaimed;
- prize preparation, dispatch/collection and delivery;
- completed or escalated.

All demo customers and contact events remain fictional. No real emails, SMS, purchases, deliveries or payouts occur.

## 3. Social media hand-off after the main draw

When a demo main draw is completed:
1. Create a social campaign linked to the competition and exact draw result.
2. Draft platform-specific mock content for Instagram, Facebook, TikTok and YouTube.
3. Use only approved competition/prize facts and winner-disclosure permissions.
4. Run the content through the demo Safety & Compliance review.
5. Present the post preview and approval request to the owner.
6. After owner approval, publish only to the private mock social feed and simulated calendar.
7. Simulate reach, engagement and clicks; feed those results into the demo analytics and business reports.

Never automatically reveal a winner's personal details. Use a fictional display name in demo content. In live mode, winner publicity requires documented permission and privacy review.

The demo must never connect to social platform APIs, create public accounts, publish real posts, spend ad money, send DMs or contact influencers. Real social publishing is a separate live integration and owner approval process.

## 4. Shared demo data and dashboards

The demo storefront, Bot HQ, Manual Admin, finance view, customer view and mock social feed must read the same isolated demo records. A competition's published status, closing state, tickets, sales, main-draw setting, draw result, winner fulfilment, creative assets and campaign must agree everywhere.

Every demo screen and event must display DEMO / FICTIONAL DATA. Demo records and play-money ledgers must never be copied into live tables or converted into live entries.

The current demo's existing automated winner simulation must be reconciled with this explicit main-draw lifecycle so there is one authoritative draw record and no competing winner-selection paths.

## 5. Safety and live transition

- No demo payment, real entry, real prize obligation, real draw, real customer contact or external social publishing.
- No bot may approve its own content, alter draw results, change eligibility after close, or bypass reconciliation.
- Owner approval is required for competition publication, draw procedure changes, public winner announcements and all live external actions.
- Live draw and payment systems remain unavailable until independent legal, security, privacy and operational checks are signed off.
- A demo pass is rehearsal evidence, not proof of legal compliance or production readiness.

## 6. Acceptance tests

### Creative studio
1. Create a competition brief on mobile and generate multiple distinct concept previews.
2. Edit the prompt and regenerate without losing the saved competition facts.
3. Attach a generated or uploaded image to the correct competition and reopen it later.
4. Save and preview a version without publishing it.
5. Edit a previously approved creative package; verify the published version remains unchanged until the new version is approved.
6. A selected game has working interaction, solution validation and accessible fallback.
7. Missing AI credentials or budget disables paid generation gracefully; manual upload and design tools still work.

### Main draw
8. Configure a competition with no main draw and verify no main draw is created.
9. Configure one or more main-draw prizes and verify the closing workflow creates the correct pending draw.
10. Mismatched ticket/order counts, duplicate numbers, refunded entries or an invalid snapshot block the draw with a useful report.
11. A valid demo draw selects unique eligible tickets without replacement and stores its snapshot hash and method version.
12. Retrying the same draw request cannot produce a second result.
13. Winner verification, contact, claim and fulfilment states are independently tracked.

### Social hand-off and isolation
14. A completed demo main draw creates platform-specific mock drafts tied to the exact competition and result.
15. Safety review blocks unsupported winner claims or disclosure without permission.
16. Owner approval publishes only to the mock feed; simulated engagement feeds demo analytics.
17. Automated tests prove demo routes/jobs cannot call real payment, email, SMS, delivery or social-publishing services.
18. Manual Admin, Bot HQ, demo storefront and finance all show matching records.
19. Existing live admin draw routes and public website behaviour remain unchanged by demo-only work.
