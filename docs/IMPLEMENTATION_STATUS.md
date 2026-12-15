# PartPing implementation status

**2026-12-16 · Marketplace branch with upstream main through 13af950.** This is the active implementation contract. The other Markdown plans predate the GitHub checkout. Their Python structure, form URLs, assumed roles, timers, pickup-only decisions and estimates describe the original proposal. They are not implemented guarantees. See [local setup](../README.md).

## Scope decisions

- The homepage and marketplace layout use Supabase session presence for navigation. Middleware checks the user on protected routes. The catalog stays public and offline preview redirects protected routes to login. Google sign-in exchanges the popup's Google ID token for a Supabase session. Legacy Firebase cookies no longer grant access.
- Keep the existing Next.js 14 App Router, TypeScript, Supabase Auth, PostgreSQL/PostGIS and Realtime. The project already has organization onboarding, public listings, optional image extraction, incoming targets and work orders. A parallel Django application would duplicate all of these.
- Treat owner-published surplus and two handoff methods as current work. Buyers can make a private inquiry from one catalog card or publish a wider need. Listing fields are public, so only include information intended for publication. A private quote no longer silently publishes a listing or copies a buyer's photo.
- Trade mode (sell or lend) and transport (pickup or delivery) are separate. A quote covers the full batch. Its optional price is the total including any delivery, distinct from a listing's indicative unit price. Pickup minutes mean time until the counter is ready. Delivery minutes mean estimated time to arrival. Both start at quote time. Confirm the final timing and exact gate by phone. There is no fleet, live tracking, payment processing or automated fit decision.

## Implemented contract

| Scope | Current behavior | Relevant plan |
| --- | --- | --- |
| Discovery | `/` and `/nearby-stock` call `search_nearby_stock`. Ownerless and own listings cannot be directly requested. `/my-stock` publishes surplus. | FR-002, FR-005, expanded FR-010 |
| Dispatch | `send_ping` checks the buyer organization. A listing inquiry snapshots its identification fields and creates one target. A broadcast from `/need-a-part` queries up to 15 other staffed organizations around the registered site. Posting and targeting commit together. An identical in-page retry uses the same request UUID. | FR-002, FR-003 |
| Response | `/incoming` calls `reply_to_ping`. Only targeted organizations can reply while open. Each can decline or update a full-batch quote with an explicit physical check, method, ETA, optional total and note. | FR-004, expanded FR-017 |
| Selection | `/requests/[id]` checks human review before `accept_request_response`. The function locks the request, checks the current quote timestamp and parent, conditionally decrements a linked listing and releases competing offers in one transaction. Pre-migration open quotes require a new response. | FR-006 |
| Handoff | During accepted status, `get_accepted_contacts` serves only the two parties. A buyer can cancel an open request or confirm receipt of an accepted one via `close_ping`. Closing removes future access to the contact projection. | FR-007, FR-008 |

The owner of the buyer organization currently performs the review. This is a self-attestation. No independent reviewer credential, hard engineering comparison, enforced ten-minute release, or coordinator suspension workflow has been implemented. A broadcast quote has no linked stock balance. Stores must reconcile stock across broadcasts, sales outside the app and duplicate listings. The current flow lacks a failure and restocking process after acceptance. Never treat acceptance as engineering approval or proof of delivery.

## Verification performed locally

- Browser checks covered guest navigation, sign-out, protected redirects with a return path and rejection of a legacy cookie alone. Synthetic HTTP responses exercised a denied request, failed organization lookup, retry with the same request ID, draft restoration without dispatch and search failure without sample stock.
- TypeScript, lint and production build passed. A browser check exercised catalog search, category filters, details and dismissal at 360 and 1350 px. Two separate browser profiles with synthetic HTTP responses exercised direct inquiry, pickup and delivery quotes, buyer review, contact display and confirmation.
- [SQL regression checks](../supabase/tests/marketplace.sql) passed with and without preexisting broad table grants in disposable PostgreSQL 18 databases using local stand-ins for identity, Supabase infrastructure and geographic functions. The original spatial column and index were adapted only in the test databases. Authenticated role checks covered organization and listing creation, access to one's own organization and denial of direct request updates. Two simultaneous authenticated database connections competing for one listed unit produced one accepted request, one open request and zero remaining units.
- No hosted Supabase project was accessed. Real PostGIS distances, Supabase grants in the target environment, OAuth/email callbacks, live Realtime delivery, photo handling and the full original acceptance suite remain to be checked. The synthetic tests do not establish field performance.

## Next verification gate

On a dedicated Supabase development project, follow the [migration order and upgrade precautions](../README.md#connect-a-development-backend) through 0010 and use two test accounts in separate profiles. Check both transport methods, route a request without a listing, revise a quote while the other profile reviews it and test that unrelated accounts cannot read the phone. Reconcile all existing accepted work orders before any shared migration. Resolve photo privacy, access restrictions, stale offers, failed handoffs, duplicate commitments across unlinked listings and the [pilot controls](SECURITY.md) before using real participants.
