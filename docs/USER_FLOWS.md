# Journeys and handoffs

The [PRD](PRD.md) defines the jobs. This document owns interaction sequences. Terminal states and release times are defined in the [lifecycle](DATABASE.md).

## F1 · Known bearing, successful handoff

```mermaid
flowchart TD
    Q[Buyer posts one need] --> I[Invited desks check shelves]
    I --> X{Identity supplied by buyer?}
    X -->|No| L[Matching dimensions give leads only]
    L --> V[Check independent records]
    V --> C[Cancel and reissue if identified]
    X -->|Yes| M{Fields agree and batch releasable?}
    M -->|No| N[Correct from evidence or pass]
    M -->|Yes| O[Supplier sets aside and offers]
    O --> R{Buyer review complete?}
    R -->|No| E[Keep sourcing or cancel]
    R -->|Yes| H[Hold one and release others]
    H --> P[Call desk and coordinate collection]
    P --> Z{Full handoff reported?}
    Z -->|Yes| A[Collected]
    Z -->|No| F[Cancel, report failure or expire]
```

| Stage | Buyer experience | Supplier experience | Observable result |
| --- | --- | --- | --- |
| Prepare · FR-001 | Sign into the correct organization, check reviewer availability and source the approved marking. | Sign into a separate organization. Keep Inbox visible during the agreed shift. | Distinct sessions and role labels. |
| Publish · FR-002–FR-003 | Choose known, enter maker and full number, quantity, urgency and pickup cutoff. Review the sharing notice, then send once. | See a routed need on refresh. No buyer phone. | One OPEN request. Buyer sees how many desks were routed. |
| Respond · FR-004 | Keep normal sourcing channels running. | Check physical label, count, release authority and condition. Enter markings independently. Separate the batch before committing. | Supplier sees decision deadline and extension terms. Buyer sees a dated offer. |
| Evaluate · FR-005 | Compare the raw fields, omitted values, ready times and zone estimates. A member can ask the on-duty reviewer to reopen the same record. | Keep batch aside. Refresh before releasing if the clock runs out. | A reviewer can see a hold control only for an eligible offer. |
| Select · FR-006 | Verify against approved evidence. Confirm pickup feasibility, choose one and wait for server acknowledgement. | Selected desk sees extended cutoff. Other desks see release on refresh. | Only a live HELD pair can reopen detail to see phone numbers. |
| Arrange · FR-007 | Call the desk. Agree terms, release process, gate, runner and exact collection time. Cancel promptly if terms fail. | Confirm recipient via existing business procedure. Recheck current hold before handing over. | No payment, dispatch or gate pass created by the app. |
| Close · FR-007–FR-008 | Check history for the supplier's report. Escalate discrepancies privately. | After full physical transfer, report collection before cutoff. Otherwise record failure if known. | Both authorized parties see the result and time. Contact access ends. |

## F2 · Worn marking or local name

1. The buyer selects “Number unknown” and enters all three mm values. If even one is missing, stop and request better evidence through the site's maintenance process.
2. A store enters a candidate with a complete marking and the same measurements. The buyer sees a **lead only**. No allocation, contact disclosure or hold button.
3. The reviewer checks independent equipment documentation. If still uncertain, reject the suggestion and continue existing sourcing procedures. If identified, cancel with IDENTIFIED, then create a new known request. All suppliers must check again. No carrying over a previous promise.

## F3 · Little coverage or slow response

An empty audience still creates a visible record marked “No desks reached”. Advise calling known suppliers immediately. No future participant sees that record automatically. With receivers but no actionable response, show an escalation reminder after five minutes. A pass or silence never implies local stock is absent. Cancel when sourced elsewhere. If cutoff passes, present the timed-out history and offer a fresh form, with no automatic rebroadcast.

## F4 · Broken promise, correction or uncertain result

- **Before selection** the store can withdraw a live item reply and post a corrected one within the cap. If another reviewer just secured it, withdrawal fails. Reopen HELD and coordinate or report failure.
- **After selection** the buyer should call before cancelling if a runner is on the way. A cancellation prepared while OPEN cannot close a newly HELD request. Reopen the hold and confirm again. The selected supplier can record failure with a reason. The system closes the incident and releases the commitment. The buyer must request a new check to try another source.
- **Connection drops after submit** show “Result unknown”. Reopen the current list or detail, compare the recorded action, then retry the same submission only if needed. Never promise pickup from a cached screen. A supplier who cannot check selection at the decision deadline must reconcile before physically releasing the batch.
- **Handoff around the cutoff** a late report cannot change EXPIRED. Reconcile with the two desks via the agreed coordinator channel. Record any discrepancy in pilot notes. An expired hold is unresolved until checked outside the app.

## F5 · Suspicious request or account

A participant shares the reference with the coordinator privately. The coordinator verifies the issue using the roster, checks the alias and confirms suspension. New access stops. Affected active commitments close as specified in [Database](DATABASE.md). Other invitations on an unaffected request remain usable. The coordinator handles urgent physical reconciliation outside the product. See [incident handling](SECURITY.md).
