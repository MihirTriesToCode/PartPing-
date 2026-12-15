# Future build plan

**Planning only.** No framework, credentials, migration, environment or test suite has been created. Begin only on explicit build authorization. Treat this as an aggressive estimate for a team familiar with the proposed stack. If A-01 fails, re-estimate before promising the full demonstration.

## Critical path

```mermaid
flowchart LR
    W0[0 Confirm scope] --> W1[1 Roster and transactions]
    W1 --> W2[2 Post and route]
    W0 --> W3[3 Comparison rules]
    W2 --> W4[4 Reply and exclude overlap]
    W3 --> W4
    W4 --> W5[5 Review and hold]
    W5 --> W6[6 Outcome and history]
    W6 --> W7[7 Suspension and recovery]
    W7 --> W8[8 Verify and rehearse]
```

Every slice must be demonstrable in a browser as soon as its prerequisites exist. Designate one integration owner. Do not spend the first half of the event on branding, inventory files or a dashboard.

| Work | Proposed owner | Depends on | Scope and exit check | Person-hours |
| --- | --- | --- | --- | --- |
| W0 | Lead with team | None | Confirm team, host, local database, one category, deadlines, status vocabulary, role boundaries and sample inputs. Agree which features will be shown. | 1 |
| W1 | Data lead | W0 | Set up application, supported dependencies, schema, migration, scoped sessions, synthetic users, common writer lock and operation receipts. Two roles isolated. FR-001, T01, T04. | 6 |
| W2 | UI lead with data lead | W1 | Request form, audience, posting limits, routing and basic lists. Refresh manually first. FR-002, FR-003, T03–T05. | 5 |
| W3 | Rules and test lead | W0 | Comparison, time functions, readiness, effective states and sample fixtures as pure rules. FR-005, T07, T09, T12. | 3 |
| W4 | Data and UI leads | W2, W3 | Item, pass, withdrawal, private response projections and cross-request stock control. FR-004, T07, T08, T11. | 5 |
| W5 | Data and rules leads | W4 | Review form, hold command, loser release, current phone projection, contention tests. FR-006, T02, T09–T12. | 5 |
| W6 | UI and data leads | W5 | Cancel, report, failed pickup, history and elapsed times. FR-007, FR-008, T13–T15. | 4 |
| W7 | All | W6 | Complete suspension and abuse checks, foreground polling, stale guidance, accessible layout and failure handling. FR-003, FR-009, T06, T16–T18, T20. | 5 |
| W8 | Rules and test lead with team | W7 | Run full suite, inspect evidence, prepare clean rehearsal, record fallback if feasible and time the presentation. T01–T21. | 8 |

**Budget.** 42 estimated person-hours plus 6 reserved for integration defects. These are combined efforts, not elapsed durations. The lead should check the schedule at each milestone. Overlap work inside each dependency boundary. While W1 lands, the UI lead can prepare static form layouts against [screen contracts](UI_UX.md), and the rules lead can prepare comparison examples. While W4–W6 land, prepare evidence checks, negative fixtures and the presentation. Give one person ownership of schema changes.

## Checkpoints for a proposed 24-hour event

| Elapsed time | Evidence required | If behind |
| --- | --- | --- |
| 2 h | Compatible local stack, agreed scope, data dictionary and role accounts planned | Resolve host or stack friction immediately. Use a familiar equivalent only with a recorded decision and the same transaction guarantees. |
| 7 h | Two profiles can post and view the same authorized request. Current browser can refresh manually. | Drop polish, keep plain forms and one shared layout. No optional features. |
| 12 h | Exact offer, mismatched suffix, lead-only and competing stock cases work | Pair on response and overlap rules. Reuse one detail template and postpone visual enhancements. |
| 16 h | One reviewed hold, scoped contacts and supplier closure demonstrated | Freeze new functionality outside missing P0 controls. Protect integration and defect time. |
| 20 h | Negative cases, cancellation, expiry, suspension, polling and scoped history checked | Keep the environment isolated. Mark unverified requirements clearly and prepare a reduced demonstration. |
| 24 h | Timed rehearsal, evidence and backup reviewed by a second person | Present verified behavior only. Disclose any recording or static walkthrough. |

**Cut order.** Drop all P1 work first. Then remove cosmetic extras and nonessential presenter conveniences. Use the documented manual refresh fallback if polling is broken and disclose NFR-003 as unmet. If still short, demonstrate the narrower known-part path and list omitted P0 items as incomplete. Never weaken tenant checks, expiry, reviewer gates, physical attestation or stock exclusion to keep a live reservation demo. If those fail, limit the demo to routing and safe responses.

**Beyond P0.** If repeated transcription is observed, trial FR-010 before FR-011. If attention fails, trial FR-013 and evaluate FR-015. FR-012 needs a named category reviewer. FR-019 precedes real data. Consider reporting, delivery or controlled alternatives only with measured need. Review [open assumptions](DECISIONS.md) and [pilot stop conditions](DEMO_PLAN.md) before expansion.
