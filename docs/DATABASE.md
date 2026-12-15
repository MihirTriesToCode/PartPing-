# Data model and lifecycle

**Authority** for stored facts, time, legal transitions and concurrency in FR-001–FR-009. This is a proposed logical schema, with no migrations. [API](API.md) owns input bounds. [Matching](MATCHING_ENGINE.md) owns derived keys and comparison. [Security](SECURITY.md) owns disclosure.

## Relationships

```mermaid
erDiagram
    AREA ||--o{ ORGANIZATION : contains
    AREA ||--o{ ACCESS : scopes
    USER ||--o| ACCESS : has
    ORGANIZATION o|--o{ ACCESS : employs
    ORGANIZATION ||--o{ REQUEST : posts
    REQUEST ||--o{ INVITATION : routes
    ORGANIZATION ||--o{ INVITATION : receives
    INVITATION ||--o{ REPLY : answers
    REQUEST ||--o| HOLD : has
    REPLY ||--o| HOLD : chosen
    ACCESS ||--o{ COMMAND : submits
```

Use generated UUID primary keys for domain rows. Use the framework user key for the one-to-one Access relation. Every field is required unless marked optional. Use timezone-aware instants stored in UTC, fixed-precision decimals for mm and integers for counts. References are foreign keys except the explicitly described action receipt. Protect referenced records against deletion. No soft rewrites of evidence.

| Record | Fields besides key | Constraints and access paths |
| --- | --- | --- |
| Area | label | Seed one row. It is the write lock for this small network. No user-supplied area selection. |
| Organization | area, alias, zone, desk_phone, receives_bearings, disabled_at? | Unique (area, alias). Zone EAST or WEST. One approved business number per desk, never a private inventory contact list. Index (area, receives_bearings). |
| Access | user, area, organization?, role | One per user. MEMBER or REVIEWER requires an organization in that area. COORDINATOR has none. Require active framework user. No organization switching. |
| Request | buyer → Organization, created_by → Access, created_at, urgency, quantity, maker?, part_no?, bore_mm?, outer_mm?, width_mm?, pickup_by, end_kind?, end_reason?, ended_at?, ended_by? → Access | Known or dimensions-only shape. End fields all null or all present. End kind CANCELLED, FAILED or COLLECTED. Cutoff after creation. Index (buyer, created_at) and pickup_by. |
| Invitation | request, supplier → Organization | Unique (request, supplier). Index (supplier, request). Created in the posting transaction. Its invitation time equals request creation. |
| Reply | invitation, submitted_by → Access, submitted_at, kind, maker?, part_no?, stock_key?, bore_mm?, outer_mm?, width_mm?, ready_at?, withdrawn_at?, withdrawn_by? → Access, withdrawal_reason? | Kind OFFER, LEAD or PASS. Only OFFER carries ready_at and stock_key. OFFER and LEAD carry full identity and dimensions. PASS has no item fields. Withdrawal fields all null or all present. Index (invitation, submitted_at) and (stock_key, submitted_at). |
| Hold | request, reply, reviewed_by → Access, reviewed_at, evidence | Both request and reply individually unique. Evidence is one of the [review sources](API.md). A row means both attestations were submitted. No separate expiry field. |
| Command | actor → Access, operation_id, action, fingerprint, subject_id, result_id, recorded_at | Unique (actor, operation_id). Index (actor, action, recorded_at). Immutable success receipt. Subject is Request for exchange actions and Organization for suspension. Result is the created or affected row ID interpreted by action. No serialized page, contact or body. |

The schema encodes one category and one condition. Posting and item replies mean new, unused bearings. An OFFER row attests physical check, release authority and temporary set-aside. A LEAD attests the store checked a candidate's marking and dimensions, with no quantity or availability commitment. A Hold row attests review for procurement and a feasible pickup plan. Show these meanings before each action. Version or explicitly migrate the evidence model if the promises change.

**Database checks.** Enforce enumerations, null groups, numeric bounds, complete dimension triples, outer greater than bore, paired identifiers, at least one identification route, positive quantity and timestamp order within each row. Reject blank required values. Use unique constraints above. Use a conditional unique constraint for one PASS per invitation. Do not put a moving clock in a uniqueness predicate.

**Service checks under lock.** Enforce same area, creator and reviewer belonging to buyer, responder belonging to invited supplier, distinct organizations, valid role, matching reply and request through Invitation, one current item response per invitation, full offer quantity by inheritance, reason/actor validity, timing, stock exclusion, post limits and active memberships. Simple foreign keys cannot express all of these. No alternate admin write path. Freeze roster aliases, zones and numbers during the demo. Corrections require disabling the affected entry and controlled reprovisioning.

## State is derived from facts

Sample database wall time `t` once per decision. For a read use one consistent snapshot. Use the decision instant after acquiring the write lock for a mutation. The network never depends on a browser timer or background cleanup. End fields represent explicit outcomes only.

```mermaid
stateDiagram-v2
    [*] --> OPEN : publish
    OPEN --> HELD : reviewer selects
    OPEN --> CANCELLED : buyer cancels
    OPEN --> FAILED : buyer suspended
    OPEN --> EXPIRED : cutoff reached
    HELD --> COLLECTED : supplier reports handoff
    HELD --> CANCELLED : buyer cancels
    HELD --> FAILED : supplier failure or either party suspended
    HELD --> EXPIRED : cutoff reached
    COLLECTED --> [*]
    FAILED --> [*]
    CANCELLED --> [*]
    EXPIRED --> [*]
```

**Request precedence.** Explicit end_kind wins forever. Otherwise `t >= pickup_by` means EXPIRED. Otherwise existence of Hold means HELD. Otherwise OPEN. A held timeout is an unreported handoff, not proof that nobody came. The selected reply stays in history. An expired open request with no hold is an unanswered or unselected search. No state reopens.

**Reply precedence**, in this order for a current read.

1. PASS remains a recorded decline. A withdrawn OFFER or LEAD is WITHDRAWN. Only a live, unselected item reply can be withdrawn.
2. A selected OFFER reads HELD while its request is HELD, then takes the request's terminal state. Its original decision timer no longer applies.
3. For remaining item replies, the decision deadline is the earlier of `submitted_at + 10 minutes` and `pickup_by`. The release instant is the earliest of selection of another reply, explicit request end and pickup_by, ignoring absent facts.
4. At or after the earlier of those instants, show EXPIRED if the decision deadline came first or tied, otherwise RELEASED. Before that instant show OFFER or LEAD. A LEAD never occupies stock. Use the effective event time in history. No write occurs on a visit.

| Command | Preconditions in addition to access | Effects in the same transaction |
| --- | --- | --- |
| Post | Valid input, buyer below both caps, accepted audience | Create Request plus all invitations, including a valid empty set. |
| Reply | OPEN, invitation, no PASS and no current item reply for it, fewer than three prior replies | Derive kind from request and action. Append a response with immutable item and timing fields. Reject a competing live commitment by this supplier on the same stock key. |
| Withdraw | OPEN, own live OFFER or LEAD | Mark withdrawal with actor, time and STORE_CORRECTION. Release its stock if any. A new check may follow subject to the cap. |
| Hold | OPEN, live OFFER on this request, active supplier, authorized reviewer, review gates satisfied | Insert Hold. Winning offer remains committed through pickup_by. All other live replies cease to be actionable. No contacts stored on Hold. |
| Cancel | Buyer, OPEN or HELD matching expected_state | Set CANCELLED and reason. Release commitments. On a held cancellation tell buyer to notify the desk before submitting when possible. |
| Report outcome | Selected supplier, HELD | Set COLLECTED with HANDOFF_REPORTED on actual full handoff, otherwise FAILED with the submitted reason. Readiness was an estimate, so an earlier actual pickup can be recorded. No auto-consumption of a digital stock count. |
| Suspend | Coordinator, active target in area | Set disabled_at. Fail target's OPEN requests and HELD requests involving it as either party with ORG_DISABLED. Withdraw its live item replies on other OPEN requests with ORG_DISABLED. Leave other buyers' requests open. No retroactive change to terminal facts. |

Every command appends one Command row. Suspension side effects share that action's actor and time and are attributable via the affected rows. Re-evaluate deadlines at that instant before applying suspension effects. A suspended desk immediately loses all subsequent access. No unsuspend action in P0.

## Consistency contract

**One short transaction per business command.** For the planned scale serializing writes within the area costs less design risk than maintaining several lock orders for overlapping requests, suspensions, quotas and shelf promises. Ordinary reads do not take this write lock.

1. Authenticate, reject malformed forms and resolve the actor's area on the server. Start an atomic block at READ COMMITTED and lock that Area row for update. Keep the read-only snapshot policy below separate from this write path. Every business writer, including suspension, must use this path. Roster provisioning occurs outside serving hours.
2. Reload access, organization activity and target scope. Check the actor's receipt key. A matching successful replay returns its original safe redirect even after a state change, with current permissions checked. A different payload for the key conflicts.
3. Read database wall time **after** waiting. Evaluate the entire transition against current rows and that instant. Reject expired, stale, ineligible or over-quota commands. On OFFER creation check all live OFFER and selected HELD commitments for this supplier and stock key, including other requests. When selecting, exclude the offer itself and fail closed on any other conflicting commitment. A past decision deadline does not free a selected live hold.
4. Write facts, invitations if needed, and the receipt together. Commit before redirecting. On any failure roll back everything. A lost acknowledgement can be replayed. Timeouts return a retryable error. Never run an external call while holding the lock.

**Read consistency.** Produce each protected projection from one database snapshot, including access, selected pair and time. Use a single joined read or an explicit read-only repeatable-read transaction for a multi-query projection. Materialize allowed fields before rendering. Never join an unscoped contact into a list. Re-read on every new request. Previously displayed information cannot be recalled.

**Scope of the guarantee.** The same supplier cannot have two active commitments under one collision key. A store may have many identical pieces, but agrees to dedicate only one batch at a time. A typo, second organization, physical sale outside the service or deliberate misrepresentation defeats purely digital exclusion. Require a labelled physical set-aside and a fresh count before a new offer, including after an overdue pickup. Reconcile ambiguous handoffs by phone.

**Evolution.** No inventory balance, notification queue, compatibility table, session token copy or analytics warehouse in P0. Use the framework's session store. For later scale measure lock wait, inspect query plans and move to narrower transactional locks only with tests proving the same invariants across all writers. See [architecture](ARCHITECTURE.md) and [race tests](TESTING.md).

PostgreSQL documents [row locking](https://www.postgresql.org/docs/17/explicit-locking.html), [partial uniqueness](https://www.postgresql.org/docs/17/indexes-partial.html), [snapshot isolation](https://www.postgresql.org/docs/17/transaction-iso.html) and the difference between [wall time and transaction time](https://www.postgresql.org/docs/17/functions-datetime.html). Django documents [atomic blocks](https://docs.djangoproject.com/en/5.2/topics/db/transactions/) and [row selection for update](https://docs.djangoproject.com/en/5.2/ref/models/querysets/#select-for-update).
