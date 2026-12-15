# Demonstration and pilot

**Pitch.** “A nearby shop can help even if its stock book is paper. Send one precise request, see who actually put the batch aside, and secure a pickup before the window closes.”

Show a concrete sourcing decision and its limits. Keep a visible **Synthetic drill** label throughout. All names, markings, measurements, times, thresholds and outcomes below are invented for testing. No compatibility, partnership, deployment, stopwatch result or avoided downtime is claimed.

## Rehearsal inputs

Use one fictitious industrial area with two zones. Prepare isolated browser sessions. All users are individually provisioned with credentials supplied out of band. Use non-dialable placeholders as business numbers and make no real calls.

| Organization alias | Zone | Receives invitations | Roles and purpose |
| --- | --- | --- | --- |
| East Works | EAST | Yes | Buyer REVIEWER in profile A, additional MEMBER for the review gate |
| Gate Stores | EAST | Yes | Supplier MEMBER in profile B, near but slower |
| West Stores | WEST | Yes | Supplier MEMBER in profile C, paper-only desk with earlier readiness |
| Mill Repair | WEST | Yes | MEMBER, deliberate pass or no response |
| Quiet Works | EAST | No | MEMBER unrelated to the request, negative privacy check |
| Closed Desk | WEST | Yes, disabled | Denied account, excluded from routing |

Prepare a separate COORDINATOR account with no organization. Use a second buyer only in the optional collision drill, where Quiet Works can post despite its routing preference. No shared inventory rows or external API data.

Anchor times to a fresh rehearsal instant **T** rounded down to the minute. Populate historical facts consistently with the [state machine](DATABASE.md). Avoid fixed calendar dates that will expire by judging time.

| Fixture | Required facts and reason |
| --- | --- |
| Live inquiry, entered on stage | East Works, STOPPED, DEMOCO, `DX-040/A`, bore 20, outside 47, width 14 mm, 2 pieces, pickup by T + 45 min. Three invitations, no self-invitation. |
| Supplier cards for the presenters | Gate Stores enters the exact item, ready in 28 min. West Stores checks `DX-040/B` first, then finds a separate correctly marked `DX-040/A` batch ready in 4 min. Use the correct batch only after independent inspection. Neither entry relies on a digital balance. |
| Earlier pickup drill | Separate East Works request for one `DX-061/C` from DEMOCO with dimensions 25, 52, 15 mm. Created T − 32, West Stores offered T − 29, ready T − 24, reviewed and held T − 27, pickup by T + 20 min. Simulated runner already at desk. |
| Unknown example | Older UNKNOWN request, all three dimensions supplied, a matching labelled LEAD previously recorded, now expired. For a live blocked-selection drill use a fresh isolated scenario with an unexpired lead. |
| Missed cutoff | A known, previously held different batch whose deadline passed five minutes ago, no explicit outcome. Include an earlier withdrawn reply on that request. Show as expired and unresolved. |
| Optional collision | In a separate run, Quiet Works requests the live marking while West Stores' batch is committed. Its second offer attempt must fail privately. |

Keep any older requests outside the buyer's rolling post window except the earlier pickup drill. Keep active buyer requests below the cap before starting. All pre-existing offers need a corresponding invitation and a coherent receipt history. Use a separate fixture for metrics or load tests. Restore only a known disposable demo dataset between runs.

## Four-minute walkthrough

| Stage time | Presenter action | What judges should be able to verify |
| --- | --- | --- |
| 0:00–0:35 | Show the earlier hold on Requests. Enter the live inquiry as the reviewer and confirm sharing. | Three desks routed. No ledger or public breakdown description. |
| 0:35–1:25 | On B enter the slower offer. On C demonstrate suffix rejection, then enter the separately checked correct batch. Use manual refresh if needed. | A similar code cannot slip through. A new paper-based participant can commit stock. |
| 1:25–2:10 | Return to A. Compare readiness, zone travel, physical check time, decision clock and deadline. | The farther desk ranks first because preparation overlaps travel. Estimates are labelled. No engineering verdict. |
| 2:10–2:45 | Simulate review against a fictional approved record. Select West Stores. Refresh B and C. | One timed hold, Gate Stores released, pair-only contact on the full detail. No real call. |
| 2:45–3:25 | State explicitly that this is a **different, earlier drill**. Switch to the earlier West Stores hold and report simulated full handoff. Show its history. | A complete closure without compressing a physical journey. The new hold remains pending. |
| 3:25–4:00 | Show the missed cutoff and the lead-only record. Close with the primary metric definition. | Failure is visible. No savings or successful restart inferred. |

If sufficient stage time is available, run the optional collision or unknown case in its own prepared session. A lone presenter should pre-stage Gate Stores' earlier valid reply on a separate prepared request and disclose the change, or rehearse profile switching. Never inject a reply into a request before it exists.

## Fallback ladder

1. Verify loopback, database, profiles, role labels, seeded times, no external assets, local power and cutoff margin before the slot. If venue internet fails, continue the prepared local run.
2. If a foreground poll stalls, show stale status, then reload the scoped page. If a write acknowledgement is missing, check the active list, detail or history before retrying. Do not bypass authorization or edit a result.
3. If the local runtime fails, use a clearly labelled recording from a successful rehearsal if one has been made. Otherwise use the [flow diagram](USER_FLOWS.md) and [comparison table](UI_UX.md) as a static walkthrough. State which steps were simulated. No recording or runnable demo is included with this plan.

## Pilot proposal

**Target cohort, not confirmed participants.** Recruit three factories, two dealers and one repair shop in one area through a local coordinator. Choose a single category from recent anonymized work orders. Ask each desk to name an on-duty responder and escalation contact. Obtain an explicit agreement about disclosure, terms and ability to release stock. Use a scheduled coverage window with at least two independent responding desks. No stock upload required.

| Stage | Owner and activity | Decision |
| --- | --- | --- |
| Preparation | Coordinator and maintenance lead observe current sourcing attempts with permission, map terminology, establish the baseline and check that the category overlaps across organizations. | If no overlap, change the category or roster before building more features. |
| Synthetic drills | Over a proposed two weeks, rotate buyers across at least ten identified practice requests plus unknown, stale and collision cases. Include a paper-only store. Use synthetic contacts and no real transfers. | Review denominators, missed responses, time spent checking, incorrect claims and willingness to continue. Separate scheduled from surprise drills. |
| Shadow trial | Only after FR-019 and all [real-data gates](SECURITY.md). Run in parallel with ordinary sourcing. Keep the normal channel available and do not delay maintenance to measure the tool. | Document acceptance, failed handoffs, safety concerns and any baseline timing gaps. Stop on a material disclosure, unsafe approval, disputed custody or duplicate commitment. |
| Limited expansion | Sponsor and technical owner review findings with the cohort. Add another desk in the same category before considering another area. | Expand only if participants would continue and an observed bottleneck justifies the next feature. |

**Proposed drill decision rule.** For ten identified drills, seek at least six timely holds, a first offer within five minutes in at least seven drills, and zero unauthorized exposures, review bypasses or double commitments. Seek at least two supply desks willing to continue. These small counts are screening criteria, not market validation. If the thresholds fail, distinguish no reach, late attention, lack of stock, mismatched identity and impractical pickup before choosing the next experiment.

Use the [PRD measurement definitions](PRD.md). Record an anonymized incident key, drill versus real, original channel start and first releasable offer, platform posting and outcome times, unusual delays, dispute flag and missing data. Collect separately reported stop and restart only with permission. Publish counts and denominators, observed times and clearly flagged estimates separately. A negative or inconclusive result is a valid finding.
