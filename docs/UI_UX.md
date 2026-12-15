# Screen and interaction specification

**Goal.** A person at a shop counter can see the next action, responsible desk, remaining time and limits of the evidence without reading a manual. Design for a 360 px phone first. This is a screen specification for [F1–F5](USER_FLOWS.md).

## Navigation

The signed-in header shows organization alias, role, zone, last successful update and Sign out. Participant navigation has **Requests**, **Inbox**, **History** and a prominent **Request a bearing** action. One detail link opens the permitted side of the same record. Use ordinary links so a colleague can reopen it after signing into their own account. A coordinator lands on a separate roster with no participant tabs.

| Screen | Information and interaction order | Empty, blocked and recovery states |
| --- | --- | --- |
| Sign in | Username, password, submit and how to contact the coordinator | Generic failure. No public registration. Expired sessions require sign-in again. |
| Requests | Live holds first within an attention summary, then deadline-ordered list with urgency, quantity, part, routed count, live offers or leads and cutoff | First use explains that a supplier must check. Zero reach warns immediately. After five minutes with no feasible offer or live lead, prompt phone fallback. |
| New request | Known or unknown → maker and number when known → three dimension fields in mm → pieces → urgency → pickup by in IST → audience and condition confirmation → send | Unknown mode explains the hold restriction before submission. Keep entered values on field errors. Never invent missing digits. |
| Inbox | Commitments, then urgent invitations. Show buyer alias, zone, remaining time, condition, quantity and own response state. | “No active invitations” differs from “Updates paused”. Show when a prior batch can be released or needs reconciliation. |
| Supplier detail | Read demand, check label, enter actual item, attest check, readiness and commitment where applicable. Pass is secondary. | Mismatch points to the differing field. Stock conflict advises checking own commitments. A stale record requires refresh. Show attempts remaining. No rival replies. |
| Buyer detail | Identity comparison first, then availability and pickup estimates. Show raw fields together, differing or omitted fields in text, and server order. | Missing buyer dimensions remain explicit. No reviewer present means a member can copy the internal request link. Lead has investigation guidance only. |
| Review and hold | Inline confirmation on the exact reply. Show full identifier, pieces, desk, ready time, hold end, evidence selector and two unchecked assertions. | Recheck expiry on submit. Stale intent returns to current state. Never silently target the newly top-ranked desk. |
| Active hold | Selected alias, item, quantity, collection deadline, contact after full reload and call checklist. Supplier sees Report collection and Report failure. Buyer sees Cancel. | Explicit confirmation for each terminal action. Remove contacts on loss of eligibility. Outcome replaces controls on closure. |
| History | Recent scoped timeline and durations with an outcome and actor role, no phone or competing desk details for suppliers | Distinguish a timed-out hold from a search with no hold. Label “Supplier reported collection”. |
| Roster | Coordinator sees alias, zone, routing preference and activity. Suspend requires confirming the exact organization and consequences. | No self-service reactivation. Already suspended is a readable state. |

## Example of an offer at decision time

Illustrative data at 10:00 IST. Use labelled rows on a phone and aligned columns on wider screens. Keep the full marking visible without horizontal scroll.

| Field | Need | West Stores offer |
| --- | --- | --- |
| Maker and marking | DEMOCO · DX-040/A | DEMOCO · DX-040/A |
| Bore × outside × width | 20 × 47 × 14 mm | 20 × 47 × 14 mm |
| Batch | 2 new unused pieces | Full batch set aside at 09:59 |
| Collection | Before 10:45 IST | Ready 10:04 · estimated collection 10:15 from WEST |
| Decision | Approved record required | Select before 10:09 IST |

Display three separate cues, “Declared fields agree”, “Store checked at 09:59” and “Technical review required”. Primary action is **Review and hold** for an eligible reviewer. Never label the item “verified compatible”, “guaranteed” or “installed”.

## Interaction rules

- Make labels persistent, clarify pieces versus millimetres, keep units outside numeric input and offer keyboard-appropriate controls. Use visible focus, logical heading order and named errors linked to fields. Aim for 44 px tap targets. Never encode urgency, selection or safety solely in color.
- Use direct verbs and unambiguous absolute times. Show local date when crossing midnight. Clamp countdowns at zero. A paused clock cannot extend eligibility. Announce meaningful transitions politely to assistive technology without reading each second.
- Loading preserves the last known status with its timestamp. A failed poll shows “Updates paused. Check again before acting.” Clear contacts, disable high-impact controls and provide Refresh. Do not discard unsent input, move focus or reorder an offer under an active confirmation.
- With scripts enabled, clear contacts on page hide or browser history restoration. Revalidate on return. Use full-page reload to restore contacts. No persisted drafts, background sync, optimistic hold or offline success badge.
- A conflict message identifies the next safe step. For example, “This offer ended. Refresh to see current offers.” A lost response says “We could not confirm the result. Check this request before retrying.”
- Use plain English for the synthetic walkthrough. Validate local language, on-site readability and numerical conventions during drills before committing to translations. [Tests T06 and T20](TESTING.md) cover stale state and accessibility.
