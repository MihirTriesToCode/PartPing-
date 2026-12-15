# Failure playbook

Each P0 response is required behavior or a named manual fallback. P1–P3 work is conditional on the [feature register](PRD.md). A residual risk remains a risk even if the corresponding test passes.

## Identity, usability and physical stock

| ID | Failure and consequence | Minimum response | Later option or remaining exposure | Test |
| --- | --- | --- | --- | --- |
| E01 | Local term, spelling variation or missing number hides a useful item | P0 route by area and fixed category. Unknown requires a complete dimension triple. Only labelled leads. | P1 FR-011 for private aliases. Unsupported scripts need validation. | T03, T07 |
| E02 | Two markings differ in punctuation, suffix, case or a leading zero | P0 preserve literal fields. Block an identified mismatch and show the difference. | P2 FR-016 requires independent evidence. False negatives are expected. | T07 |
| E03 | Same code, different sizes, mixed inches and mm, decimal typo or swapped axes | P0 explicit mm, full triples, exact comparison and range checks. Missing buyer dimensions are visible. | Plausible but erroneous input still requires a human record check. | T03, T07 |
| E04 | Candidate looks right but its application, provenance or condition is wrong | P0 exclude used stock, require explicit review and allow rejection at gate. Never authorize use. | P2 FR-016 only under a site-approved process. No algorithm guarantees fitness. | T08, T13 |
| E05 | Paper count is stale, reserved for internal use or partly available | P0 ask for a fresh check, full quantity and release authority, otherwise pass. No split or total stock exposure. | P1 FR-010 remains a hint. Off-platform consumption is still possible. | T07, T11 |
| E06 | Wrong label or quantity discovered after submission | P0 withdraw and recheck, or cancel and reissue. After selection the supplier reports failure. | Repeated corrections trigger a coordinator review. | T08, T13 |
| E07 | Same supplier, two buyers, duplicate spellings or two staff members | P0 serialize commitments, exclude a shared stock key across requests and require a physically labelled batch. | Incorrect key or duplicate supplier accounts can bypass logical exclusion. Review during enrollment. | T10, T11 |
| E08 | Formulas, ambiguous units or duplicate spreadsheet rows | P0 no import or file endpoint. Manual verification only. | P2 FR-014 bounded preview and repeat-import tests before release. | T17 |

## Timing, operations and adoption

| ID | Failure and consequence | Minimum response | Later option or remaining exposure | Test |
| --- | --- | --- | --- | --- |
| E09 | Nobody joined, no current inventory or only the buyer opted in | P0 requires no inventory. Show original reach including zero, suggest existing channels immediately. | Recruit by category and staffed shift before growing geographically. | T05 |
| E10 | Supplier offline, declines, misses the browser or never replies | P0 explain foreground delivery and show five-minute fallback. Use parallel calls. No automatic extension. | P1 FR-013 and P2 FR-015 if missed attention dominates. | T05, T06 |
| E11 | Closest desk has a late release, far desk has a faster pickup | P0 compare estimated collection times and show assumptions. Recompute before selection. | P2 FR-017 if delivery is needed. Traffic and return travel are unmeasured. | T09 |
| E12 | Clock skew, midnight rollover, delayed transaction or stale tab | P0 server clock after lock, half-open deadlines, full IST date, recheck on submit. | Monitor server clock health before pilot. | T03, T12 |
| E13 | Two reviewers select different offers, or a store withdraws while selected | P0 serialize, commit one legal transition, reject stale intent. Never auto-select a replacement. | Physical communication can lag the winning transaction. | T10, T12 |
| E14 | Repeated taps, lost response, database interruption or reconnect | P0 actor-scoped receipts, rollback, resync before retry, no offline promises. | New operation IDs can create distinct incidents. Check active requests first. | T04, T18 |
| E15 | Buyer cancels while a runner is en route or supplier reports a handoff | P0 call before cancellation when possible. Reject cancellation from a stale OPEN form after selection. First legal terminal action wins. No edits. | Coordinator reconciles disputes. P2 review stronger evidence before scaling. | T12, T13 |
| E16 | Offer expires unnoticed or pickup is late and actual handoff unknown | P0 refresh before physical release, recheck before next offer. Preserve timed-out hold in history. No late backdating. | Missed report is unresolved. Phone reconciliation may be needed. | T08, T12, T15 |
| E17 | Price, ownership, gate pass or release approval fails after selection | P0 confirm terms by phone, report failure or cancel. Start a new request if needed. | Validate terms before real exchange. See A-08. | T13 |
| E18 | A shift changes and the creator leaves or reviewer is unavailable | P0 organization-scoped history and separate reviewer login. No temporary role override. | Staff the roster or stay with ordinary procurement. | T01, T14 |
| E19 | Sellers tire of inventory upkeep, noise or no-shows | P0 no ledger maintenance. Easy pass, post caps, short commitments and voluntary participation. | Measure interruption and withdrawal burden. P1 pause routing. | T05, T17 |

## Disclosure, integrity and reporting

| ID | Failure and consequence | Minimum response | Later option or remaining exposure | Test |
| --- | --- | --- | --- | --- |
| E20 | Competitor probes another desk's records or reads cached numbers | P0 scoped projections, no catalog, no contacts in fragments, no-store and current access checks. | A participant can still copy a number or infer a breakdown. Obtain agreement before real use. | T02, T16 |
| E21 | Fake offers, inflated urgency, spam or a compromised account | P0 closed roster, limits, attributable commands, private complaint route and suspension. | P2 FR-019 required before live pilot. A trusted employee may still lie. | T16, T17 |
| E22 | Desk suspended during a live offer or hold | P0 immediately block access, withdraw affected offers or fail affected commitments atomically. Do not alter prior closures. | A dispatched runner may still require a coordinator call. | T16, T18 |
| E23 | Buyer treats an expired offer as stock or a lead as engineering approval | P0 show separate evidence labels, server-side hold gate and explicit expiry. | Test comprehension with a new operator. Stop live trial on misunderstanding. | T07, T08, T20 |
| E24 | Polished demo misrepresents saved downtime or excludes failures | P0 identify synthetic data, expose failures and denominator, record events separately from manual assumptions. | P2 FR-018 after disclosure review. Real causal impact remains unproven. | T14, T15, T21 |
