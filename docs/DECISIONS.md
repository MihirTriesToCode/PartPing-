# Decision and validation log

**2026-12-16 · D-12 · Upstream auth and permissions.** Use one Supabase session for both email and Google sign-in. The Firebase popup supplies the Google ID token. Keep upstream migration 0008 in place and sequence the PR's transaction and availability migrations after it. Reversing the order would restore direct writes to requests, targets and quotes. See [upgrade precautions](../README.md#connect-a-development-backend) for earlier PR databases.

**2026-12-15 · D-11 · GitHub integration.** Adopt the actual PartPing Next.js and Supabase repository. Retain direct public surplus discovery alongside urgent requests. Support supplier delivery and buyer pickup through negotiated quotes. This revises D-01, D-02, D-03, D-04, D-05, D-06, D-07 and D-09 for the current branch. See [implementation status](IMPLEMENTATION_STATUS.md) for which controls exist and which remain proposed.

## Original planning baseline

**Status** · All decisions below are recommendations for the future build. The problem, user groups, constraints and requirement for human verification come from the brief. The project name, scope, stack, release gates, numeric limits and delivery estimates are proposed. No participant interviews, signed agreements, existing application or operating measurements were supplied.

## Product and architecture decisions

| ID | Choice and reason | Alternative, cost and trigger to revisit |
| --- | --- | --- |
| D-01 | Request-first, opt-in area inbox. Useful even with zero digitized inventory. | A maintained catalog could return instant results but requires accurate balances and sharing. A broker can screen requests but has to be continually available. Trial private hints when repeated entry dominates. |
| D-02 | One bearing family and one area with coarse zones. Preserve complete markings, accept dimensions-only leads and forbid substitutes. | Broad categories improve coverage but require category-specific evidence and units. Add the next category only with a knowledgeable reviewer and test cases. |
| D-03 | Commit a full batch on OFFER for ten minutes. One chosen offer extends to cutoff. Use a conservative supplier stock key. | Reserving only after a second supplier acknowledgement reduces idle time but adds another urgent round trip. Count lost offers, idle holds and complaints before changing the promise. |
| D-04 | Use a nominated buyer reviewer at selection, including when that person posted the need. | Two independent approvers improve separation of duties but may leave a small shop unable to respond. If site policy requires dual control, block that site until the flow supports it. |
| D-05 | Server-rendered Django with first-party sessions, forms and a small refresh script. | A separate SPA and API add authentication and state coordination work. A team already fluent in an equivalent full-stack framework could preserve the contracts with less ramp-up. Reassess at kickoff. |
| D-06 | PostgreSQL with one area write lock, derived expiry and immutable successful receipts. | SQLite is attractive for setup, but Django's [row locking behavior](https://docs.djangoproject.com/en/5.2/ref/models/querysets/#select-for-update) differs. Fine-grained locks scale further but complicate cross-request exclusion. Revisit on measured contention. |
| D-07 | Browser polling with explicit stale state plus existing phone channels. Estimate collection from declared readiness and zone travel. | WebSockets do not solve closed browsers. External messaging needs consent and delivery operations. Route APIs add outages and more location disclosure. Measure missed alerts and ETA errors independently. |
| D-08 | Manual entry and deterministic comparison. No inference service in the critical path. | Fuzzy hints can improve private recall. Similarity can collapse safety-relevant suffixes. Require a reviewed evaluation corpus before automating transcription. |
| D-09 | No money movement, exact addresses, shipping or automatic usage authorization. One supplier reports a pickup. | Escrow, proof of delivery and buyer countersignature might reduce disputes but expand scope. Verify reports manually in the pilot. Add stronger evidence if disputed. |
| D-10 | Derive scoped history from domain records and keep an action receipt, without a separate event system. | An audit stream adds another consistency obligation. Introduce a transactional delivery record if external notifications become required. |

## Assumptions and open questions

These are falsifiable planning inputs. Each row identifies who must decide and what changes if the answer is unfavorable. None prevents writing this plan.

| ID | Assumption and impact | Validation question, owner and checkpoint | If false |
| --- | --- | --- | --- |
| A-01 | Three builders, about 24 elapsed hours and 48 productive person-hours, with one person familiar with Django and PostgreSQL | At kickoff, lead checks duration, skills, machine and local database access. | Apply [cuts](IMPLEMENTATION_PLAN.md). If core guarantees cannot fit, present a limited workflow honestly. |
| A-02 | A single area can recruit two independent supply desks and buyers needing the same bearing family. | Before pilot, coordinator asks for anonymized examples of recent needs and coverage by shift. | Choose a different reviewed family or area. Avoid cross-area spam. |
| A-03 | A person can watch an inbox while on duty and perform a check within minutes. | During drills, pilot lead records missed prompts, time to first check and interruptions per desk. | Change shift coverage or gate a real pilot on FR-015. |
| A-04 | Stores can set aside full batches for 10 minutes and extend to a 15–120 minute pickup cutoff. | Before live operation, store managers approve timing and release procedure. Test concurrent demand, short notice and no-shows. | Shorten the promise or require a second acknowledgement. Revisit all state and race tests. |
| A-05 | Buyer records and authority are available for exact-marking review. Stored dimensions and ASCII inputs cover the drill examples. | Maintenance lead checks known labels, suffix conventions, terminology, excluded applications and who may attest. | Keep unsupported items outside this lane. Adapt the template or review process before onboarding. |
| A-06 | Alias, urgency, zone and scoped demand disclosure are acceptable. Business phones may be shared after selection. | Each firm's sponsor reviews sample screens, data handling and participation terms before real use. | Minimize the audience further or stop that onboarding. No implied consent. |
| A-07 | Buyers have a runner and can travel while a store prepares. Same-zone 5 and cross-zone 15 minutes are demo placeholders. | Coordinator times representative pickup legs, release checks and gate delays during staffed drills. | Recalibrate before live use or remove the timing gate and collect an explicit ETA through a reviewed change. |
| A-08 | Participants can settle terms and meet transfer rules by phone after a temporary hold. | Procurement lead checks purchase order, tax, pricing, gate and transport requirements before pilot. | Add an approved preliminary terms step or exclude those transfers. |
| A-09 | Pressure and abuse limits suit the pilot. Cancellation and supplier-reported closure are credible proxies. | Product owner reviews cap hits, disagreements, duplicates and repeat incidents after every drill day. | Revise limits or require dual acknowledgement before making impact claims. |

**Change process.** Add a dated entry explaining new evidence, alternatives, affected IDs and the superseded rule. Update the authoritative document, contracts, scenarios and tests in the same change. No proposed default is a field finding.
