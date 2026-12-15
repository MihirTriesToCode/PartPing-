# SpareRelay · Product requirements

**Planning draft v1 · Proposed scope · No field evidence yet**

A maintenance team should be able to ask nearby stores to check one bearing, see when someone physically found it, and secure a time-limited pickup with one accountable counterparty. A supplier should be able to participate with a paper register and a staffed phone. The unit of value is a **credible pickup commitment before the cutoff**. A list of similar products is a poor proxy for that outcome.

## 1. What we know and what we need to learn

**Given in the brief.** Downtime is costly, parts can be nearby but undiscovered, inventory can be inaccurate or offline, and the network must start small. Participants include maintenance, procurement, SME factories, surplus holders, dealers and repair shops. The brief requires hackathon feasibility, privacy, and separate treatment of compatibility and stock. MIDC and MIHAN are examples of the intended setting. No particular site, partnership, budget, team size or response rate is confirmed.

**Working diagnosis, to test by observing the last three sourcing incidents at each willing site.** These are workflow hypotheses, not interview findings.

| Stage today | Likely bottleneck and cause | What to ask or observe | Design consequence |
| --- | --- | --- | --- |
| Identify the failed item | Local name, copied number or worn label omits a variant. Procurement may lack the equipment context. | Compare the first message with the eventually ordered identifier, with permission. | Preserve the raw markings. Route incomplete requests but limit what they can authorize. |
| Look through stores and call known vendors | Contacts live with one person. Serial calls exclude nearby surplus and the next shift repeats them. | Who was called, in what order, and how did a shift change affect it? | Send one scoped request to a small, known group in parallel. Share status within the organization. |
| Ask whether a part is available | A ledger can include consumed, defective or ring-fenced stock. A seller may have to obtain release approval. | Ask the storekeeper to distinguish on-hand, releasable and set aside. | Require a fresh physical check and release authority. Give suppliers an easy decline. |
| Compare responses | Price, supplier distance and a fast reply say little about gate readiness. | Time the wait for dispatch, gate clearance and travel separately. | Compare estimated pickup time and show the assumptions. |
| Agree, collect and close | A verbal promise can overlap another order. A failed trip may never be recorded. | Identify who sets stock aside, who can release it and how a missed pickup is reconciled. | Give the promise a deadline and owner. Capture the outcome without claiming a restart. |

The structural obstacle is participation. A supplier shoulders the cost of maintaining data while a stranger receives much of the value. Buyers can also expose a breakdown or bargaining position by broadcasting a detailed request. A network has to earn both disclosures. Ask for a shelf check in exchange for a qualified lead, keep the request narrow and warn who will receive it. Let a factory ask on one day and supply on another. Do not introduce rankings or reciprocity penalties that encourage invented confirmations.

### Stakeholders and jobs

| Persona | Story and incentive | Friction or veto | P0 evidence of success |
| --- | --- | --- | --- |
| Maintenance lead, designated reviewer | As the technical owner I want to compare a marking with my approved records before anyone travels. | A similar suffix or missing spec can invalidate the choice. | Can reject every offer or explicitly attest one identified candidate. |
| Buyer or shift coordinator | I want one request and a realistic pickup plan while I keep calling existing vendors. | Interruptions, weak signal, internal purchasing approval and uncertain gate hours. | Can resume a shared request, see the deadline, cancel when sourced elsewhere and contact the selected desk. |
| Dealer counter staff | I want relevant local demand and a clear release time for stock I put aside. | Time spent checking when no buyer turns up. | Can respond, see selection or release and report handoff. |
| Surplus factory storekeeper | I want to offer a releasable item without revealing my other spares or total stock. | Competitor visibility, reserve stock policy and signatory limits. | Other parties see only the scoped response. No ledger required. |
| Repair shop owner | I want to respond from a label and an actual shelf check. | Paper stock and many used items. | Can provide an unused item or pass. Used/reconditioned stock is out of scope. |
| Area coordinator and sponsor | I want a credible roster and evidence that calls are turning into pickups. | Fraud, complaints, disclosure, weak coverage and unsupported ROI claims. | Can suspend a participant and review de-identified drill counts under controlled access. |

## 2. Direction and boundaries

**Vision.** Build a trusted local channel for time-sensitive sourcing, starting with a staffed group within one industrial area. Validate the willingness and ability to respond before investing in catalog ingestion.

**Proposed differentiator.** Each response answers three separate questions. What is on the label? Who checked and set it aside, and until when? When could a buyer collect it? The buyer can compare competing replies without access to a competitor's inventory. Selection extends one commitment and releases the rest.

| Approach considered | Works well when | Weakness here | Decision |
| --- | --- | --- | --- |
| Phone tree or moderated messaging group | Small group, existing trust, urgent exceptions | Unstructured variants, disclosure to the group, hard to see which promise still stands | Keep as parallel fallback and pilot baseline. |
| Searchable inventory marketplace | Participants maintain reliable catalogs | High entry cost, sensitive balances, stale positives | Defer private recall aids. No public catalog. |
| Concierge broker | Few participants need help interpreting demand | A single dispatcher can bottleneck the response and see all inquiries | Use a coordinator for recruitment and escalation only. |
| Scoped request with expiring offers | Staff can respond during agreed hours | Requires attention, may interrupt stores, gives no instant answer | Test first. Stop or change channels if responders miss the window. |

**P0 boundary.** One invited area, two coarse zones, one bearing family described by bore, outside diameter and width, new unused units only, one line per request, full quantity from one source, buyer pickup. One designated reviewer can also be the creator. Company procurement, payment, authority to transfer, gate passes, transport, authenticity checks, installation and restart stay with the parties. No public registration, inventory browsing, chat, file upload, automatic substitutes, delivery guarantees or unstaffed alert promise. The demonstration uses synthetic data only.

**Journeys.** A buyer posts a known part → participating stores check shelves → a reviewer compares timed offers → one hold reveals the two desks → the supplier records collection. If identity is unknown, matching measurements produce leads for investigation → the reviewer consults independent records → the buyer closes and issues a new identified request. No reply or an impossible deadline leads to parallel sourcing and an explicit end. See [flows](USER_FLOWS.md) for alternatives and [decisions](DECISIONS.md) for assumptions and validation owners.

## 3. Feature register

This is the sole priority register. P0 is the demo release gate. P1 is optional after that gate. P2 is post-event work, some of which is required before real data. P3 requires new evidence. Complexity is relative to the proposed stack. **S** is a local change, **M** spans UI and storage or permissions, **L** involves concurrency, external systems, safety review or substantial operations. Estimates are planning judgments.

### P0 · Complete a sourcing attempt

| ID and capability | User problem and business value | Depends on · size | Observable acceptance | Edge tests |
| --- | --- | --- | --- | --- |
| FR-001 · Provision a private roster, sessions and roles | Coordinator admits known desks. Members can act for one organization without publishing contacts. | Approved synthetic roster · M | Member, reviewer and separate coordinator have distinct rights. Inactive, unassigned and foreign actors cannot read protected records. | T01, T02 |
| FR-002 · Post a structured, time-bound request | Buyer describes one need despite inconsistent names. Avoid repeated calls and malformed demand. | FR-001 · M | Accept an identified bearing or dimensions-only request. Show recipients' scope before submission. Reject incomplete identity, invalid sizes and past dates. Same submission creates one record. | T03, T04 |
| FR-003 · Route to opted-in local desks and refresh the inbox | Paper-based stores see relevant demand. Buyer knows whether anyone was reachable. | FR-002 · M | Snapshot each eligible organization once, exclude self, order by urgency and deadline, show zero reach and no-response guidance. Refresh without an external provider. | T05, T06 |
| FR-004 · Record shelf check, timed offer, lead, pass or withdrawal | Store can answer without an inventory file. Buyer can distinguish a fresh commitment from a hint. | FR-003, FR-005 rules · M | Require a complete eligible physical check for an offer. A lead never blocks stock. Expired or withdrawn offers cannot be selected. Recheck for a new offer. | T07, T08, T11 |
| FR-005 · Compare identity, dimensions and pickup time | Reviewer avoids misleading lookalikes and trips to slow desks. | FR-002 · M | Display raw fields, explain comparison and order offers by estimated collection. Block conflicting identifiers or sizes. Missing identity yields lead only. | T07, T09 |
| FR-006 · Review and hold exactly one offer | Designated buyer avoids competing commitments and unauthorized choices. | FR-004, FR-005 · L | Current reviewer attests evidence and pickup feasibility. One selected response per request. Supplier cannot concurrently commit the same stock key. Other offers release immediately. | T08, T10, T11, T12 |
| FR-007 · Coordinate pickup and record outcome | Selected desks need a contact, clear cutoff and a way out on failure. | FR-006 · M | Reveal the pair's desk contacts only during a live hold. Buyer can cancel. Selected supplier can report collection or failure. A missed cutoff closes access. | T02, T12, T13 |
| FR-008 · Show scoped history and elapsed times | Shifts need continuity. Sponsor needs honest evidence of response and closure. | FR-003, FR-004, FR-007 · S | Derive a time-ordered record from stored facts and deadlines. Distinguish lead, offer, hold and handoff. Reproduce metric counts from a fixed drill without a dashboard. | T14, T15 |
| FR-009 · Contain abuse and suspend an organization | Coordinator limits spoofing, nuisance requests and exposure from a compromised desk. | FR-001, FR-007 · M | Enforce post caps. Coordinator can disable an organization, invalidating access and resolving affected commitments atomically. Coordinators cannot reserve. | T01, T16, T17 |

### P1–P3 · Options with a reason to exist

Future acceptance criteria describe entry tests for a later design. No future endpoint, table or dependency is implied in P0.

| ID · priority and feature | User problem and value | Depends on · size | Acceptance and edge case |
| --- | --- | --- | --- |
| FR-010 · P1 Private shelf shortcuts | Storekeepers repeatedly transcribe labels. A private saved reference speeds the next check. | FR-004, FR-005 · M | Owner can save, edit, archive and find a marking with an optional bin and last check. Flag duplicates and old hints. Never auto-offer or reveal another organization's entries. |
| FR-011 · P1 Local terminology and typo hints | Buyer or store knows a nickname. Find a saved candidate faster. | FR-010 · S | Curated aliases and close spellings return labelled private suggestions. Ambiguous suffixes stay distinct. No change to the strict gate. |
| FR-012 · P1 Additional category, starting with belts | Buyers need more coverage. An independent category expands eligible incidents. | FR-002, FR-005, reviewed category template · M | Route only to opted-in desks for that category. Reject missing profile or ambiguous length basis. Test category-specific units and isolation before enablement. |
| FR-013 · P1 Shift reminder and availability switch | A supplier may miss foreground polling. Reduce requests sent to unattended desks. | FR-003 · M | Desk can pause future invitations and see pending promises. Existing holds survive pause. No claim of background delivery. |
| FR-014 · P2 Spreadsheet onboarding | Dealers with many lines need private bulk entry. Reduce retyping. | FR-010, FR-019 · L | A bounded CSV exported from a spreadsheet previews accepted, rejected and duplicate rows. Confirmed repeat import adds no duplicates. Reject formulas and ambiguous units. No stock confirmation. |
| FR-015 · P2 Opt-in external alerts | Off-screen responders miss requests. Improve reach in staffed hours. | FR-003, FR-013, FR-019, approved provider · L | Send a generic link once per invitation and channel, honor opt-outs and quiet hours, suppress stale retries, show failures internally. Provider outage leaves inbox usable. |
| FR-016 · P2 Controlled alternative review | Engineers need to evaluate a different part without implying equivalence. | FR-005, FR-019, site-approved process · L | Require a qualified reviewer, scoped equipment context, authoritative documentation, recorded decision and expiry. Missing, revoked or contradictory evidence blocks progression. No automated authorization. |
| FR-017 · P2 Pickup and delivery options | Buyers without a runner need a realistic arrival window. | FR-007, supplier terms · M | Compare promised arrival windows separately from pickup. Require explicit acceptance of method and revised terms. Missed window has an exception path. |
| FR-018 · P2 Pilot reporting | Sponsors need reproducible evidence of value. | FR-008, FR-019 · M | Aggregate by cohort with counts, failure reasons and missing baselines. Suppress small groups under an agreed disclosure policy. No fabricated savings. |
| FR-019 · P2 Operational controls for real data | Administrators need accountable enrollment, recovery, offboarding and retention. | FR-001, FR-009, security sign-off · L | Test verified contacts, privileged MFA, role revocation, complaint handling, agreed deletion, restore and incident drills. No real pilot until the [release gate](SECURITY.md) passes. |
| FR-020 · P3 Assisted paper digitization | A shop has handwritten records. Reduce input effort if transcription is the bottleneck. | FR-014, permission to process images · L | Every extracted field remains a draft until checked. Unreadable suffix or unavailable recognition service falls back to manual entry. |
| FR-021 · P3 Expand to neighboring areas | An isolated cluster may have low coverage. Widen reach with consent. | FR-015, FR-019, independent local pilots · L | Explicit audience preview and opt-in are required before each expansion. Revoked permission prevents new sharing. Existing area isolation tests still pass. |

**Deferred ideas without a requirement.** Native workbook parsing adds format and file-handling risk when CSV export is enough to test demand. Semantic retrieval cannot establish fit and has little to search at launch. A price marketplace, reputation scores and ERP synchronization need evidence of a different bottleneck. Do not put these on the critical path.

## 4. Business rules and service targets

- **BR-01** · Need and response describe one full quantity. No partial fulfillment, editing after publication or self-supply. Correct a mistake by cancelling or withdrawing and entering a fresh record.
- **BR-02** · A match is a comparison of declared fields. A reviewer attests suitability to pursue procurement using independent evidence. The system never approves installation. An unidentified request cannot be converted into a hold.
- **BR-03** · An offer is a short supplier commitment. A hold extends the selected commitment to the pickup cutoff. A lead, pass or expired record commits nothing. No automatic promotion of a runner-up.
- **BR-04** · Use server time and half-open intervals. Display the absolute cutoff and remaining time. A deadline reached exactly is already closed. [Database](DATABASE.md) defines all state precedence.
- **BR-05** · Disclose only what a participant needs at the current step. A scoped request still reveals demand. The buyer must see and accept that exposure before posting.
- **BR-06** · Collection is a supplier report. A no-show, cancellation, timeout or external purchase cannot count as a platform collection. No outcome establishes installation, uptime or money saved.

| ID | Proposed demo acceptance target | How to evaluate |
| --- | --- | --- |
| NFR-001 | No cross-organization data outside the explicit projections and no unauthorized transitions | T01, T02, T16, T17 across pages, refreshes and direct posts |
| NFR-002 | Exactly one winning commitment under competing writes, zero orphan writes after failure | T04, T10–T12, T18 against PostgreSQL |
| NFR-003 | On the rehearsal machine, p95 server response under 1 s at 10 active sessions, 100 requests and 500 replies. A foreground update appears within 20 s of commit on a healthy connection. | T06, T19 with timings and machine recorded |
| NFR-004 | All critical controls usable at 360 px and by keyboard. No status conveyed solely by color. A rehearsed operator posts a known request within 60 s after sign-in. | T20, record failures as well as completions |
| NFR-005 | Lost responses recover without silent duplicate commitments. Stale screens explicitly report uncertainty. Demo works without internet on a prepared host. | T04, T06, T18, T21 |
| NFR-006 | Every successful business command attributable to an actor and time. No contacts, credentials or part details in operational logs. | T14, T17 |

## 5. Success and learning

No outcomes have been measured. Targets below are hypotheses for a pilot decision, not user research. Use one completed observation window, separate drills from real incidents, group by creation date and wait until every included deadline has passed. Count each request once, including zero reach, cancellation and reposts. Flag repeated incidents in the pilot notes so request counts cannot be passed off as distinct breakdowns.

| Measure | Definition | Interpretation |
| --- | --- | --- |
| Primary · timely hold rate | Identified requests with a recorded hold before cutoff divided by all identified requests | Includes subsequently failed holds. Report those failures beside it. |
| Reach and response | Requests with at least one invitation / all requests. Separately, invitations with any reply including pass / all invitations. | Separates enrollment gaps from silence. An invitation is no proof of viewing. |
| Time to first offer | First valid OFFER submission time minus posting time on identified requests with offers. Show median, sample size and count with no offer. | Include subsequently withdrawn offers and disclose their count. Leads and passes excluded. |
| Pickup reliability | Supplier-reported collections / all holds. Break out expired, failed and cancelled holds. | Compare to buyer notes using voluntary follow-up. Treat disputed reports as unresolved in pilot analysis. |
| Unidentified demand | Dimensions-only requests with at least one lead / all dimensions-only requests | Follow up manually on whether identity was independently resolved. Never count leads as offers. |
| Sourcing time and downtime | With consent, pair regular-channel and network timestamps for comparable inquiries. Separately record reported stop and restart times and other blockers. | Report paired time differences and missing data. Neither a faster offer nor a collection proves avoided downtime. No currency conversion without a validated model. |

Use raw fractions and mark a zero denominator **N/A**. [Demo and pilot plan](DEMO_PLAN.md) sets proposed decision thresholds, recruitment steps and stop conditions. The main risks are inattentive desks, privacy-driven refusal, wrong identifiers, shelf promises broken outside the platform and unrealistic pickup timing. See [failure playbook](EDGE_CASES.md) for controls and residual risks.
