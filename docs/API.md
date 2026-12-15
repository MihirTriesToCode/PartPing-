# HTTP and interaction contracts

**Proposed P0 interface.** One origin, server-rendered HTML, standard form submissions and small HTML refreshes. No public API, JSON mirror or browser-supplied tenant context. These paths are design contracts for future implementation. [Security](SECURITY.md) defines field visibility and [Database](DATABASE.md) defines transition precedence.

## Common protocol

- GET returns 200 HTML on success except for the root redirect. POST takes URL-encoded form fields with CSRF protection and returns **303** to a local GET on success. No state changes on GET. Use the exact trailing slash shown. Unsupported methods return 405. Reject unknown, duplicate or unparseable fields, excluding documented framework and form controls.
- `r`, `p` and `o` denote request, reply and organization UUIDs, respectively. Resolve nested IDs together through an authorized scope. Reject all attempts to override ownership. Derive role, organization, timestamps, kind, state, travel estimate and stock key on the server.
- All business POSTs carry a server-issued random UUID `operation_id` in a hidden field in addition to a CSRF token. Login and logout only require CSRF. Booleans below must be explicitly checked and submitted as `yes`. Optional blank fields become absent. Reject bodies above 16 KiB. No attachments.
- Use UTF-8. Render absolute times with date, time and IST, plus relative time where useful. `pickup_by` input is a local minute in `YYYY-MM-DDTHH:mm` explicitly labelled Asia/Kolkata. Convert once on the server. All interval checks use the [database clock](DATABASE.md).
- Every protected response including fragments and errors is private and non-cacheable. Lists use `page`, a positive integer defaulting to 1, 25 results per page with stable UUID tie breaks. Empty pages render an empty state. Use a full page for initial load and ordinary links for navigation.

## Pages and read projections

| GET path | Allowed audience | Required result |
| --- | --- | --- |
| `/login/` | Anyone | Username and password form, generic failure. No organization lookup or account hints. |
| `/` | Authenticated | Redirect 303 to `/requests/` for participants or `/roster/` for coordinator. |
| `/requests/` | MEMBER, REVIEWER | Own organization's OPEN and HELD requests, earliest cutoff first, then newest creation and UUID. Include original reach, live item counts, status and last refresh. |
| `/requests/new/` | MEMBER, REVIEWER | Post form with buyer zone, area, audience description, approximate desk count, disclosure notice and fresh operation ID. |
| `/inbox/` | MEMBER, REVIEWER | Invited OPEN requests and own selected HELD requests in [inbox order](MATCHING_ENGINE.md). Include own response state. Move completed passes and invitations with three exhausted attempts and no live reply to history. |
| `/history/` | MEMBER, REVIEWER | Own terminal requests, terminal invitations and closed participation such as PASS, exhausted attempts without a live reply, or another winner. Newest request first. Show only the relevant side's facts. |
| `/requests/{r}/` | Buyer or invited organization | Role-specific detail, ordered responses or own reply, calculated deadlines, permitted actions with individual operation IDs and safe timeline. Losing desks see a generic closure. |
| `/roster/` | COORDINATOR | Area aliases, zones, routing flags, active status and suspension forms. No request details, credentials or phone directory. |

`/requests/`, `/inbox/` and `/requests/{r}/` also accept `fragment=updates`. Return only that page's authorized status region, server timestamp, freshness indicator and link to reopen the full current record. Never return contacts or new command forms in fragments. Include the selected reply ID and hold expiry for its two parties so the page can clear stale details. On a relevant state change disable obsolete actions and prompt a full reload for new actions or contacts. Do not replace a partially completed form. Manual reload works without JavaScript. The live demo assumes JavaScript for automatic clearing and countdowns. Treat a script-free page as a snapshot and reload before acting.

## Commands

| POST path | Actor and body in addition to common fields | Successful projection after redirect |
| --- | --- | --- |
| `/login/` | Anyone · username, password | `/` with authenticated session |
| `/logout/` | Signed-in user, including a disabled desk · no business fields | `/login/` after session invalidation |
| `/requests/` | Participant · request fields below | `/requests/{r}/` showing OPEN and invitation count |
| `/requests/{r}/replies/` | Invited desk · response fields below | Same detail with own response and exact set-aside or lead deadline if applicable |
| `/requests/{r}/replies/{p}/withdraw/` | Invited owner of live item reply · no extra fields | Same detail, WITHDRAWN and remaining attempts |
| `/requests/{r}/replies/{p}/hold/` | Buyer REVIEWER · `evidence` = APPROVED_BOM or APPROVED_RECORD, `reviewed`, `pickup_feasible` | Same detail showing HELD, selected pair, business numbers and cutoff |
| `/requests/{r}/cancel/` | Buyer participant · `expected_state` = OPEN or HELD from the displayed form, plus `reason` = SOURCED_ELSEWHERE, CORRECTION, IDENTIFIED, NO_LONGER_NEEDED or NO_RESPONSE | Same detail with CANCELLED, no contacts |
| `/requests/{r}/outcome/` | Selected supplier · `result` = COLLECTED or FAILED. Only FAILED accepts and requires `reason` = STOCK_LOST, TERMS, REJECTED_AT_GATE or PICKUP_FAILED | Same detail showing terminal report and time, no contacts |
| `/roster/{o}/suspend/` | COORDINATOR · `confirm` | `/roster/` with target disabled. Side effects defined in [lifecycle](DATABASE.md). |

### Request fields

| Field | Rule |
| --- | --- |
| `urgency`, `quantity` | STOPPED or AT_RISK. Integer 1–50 individual pieces. No boxes, fractions, split quantities or used items. |
| `pickup_by` | At least 15 minutes and at most 120 minutes after decision time, inclusive. Display a rounded-up valid suggestion. This is the last collection boundary, not a restart estimate. |
| `identity` | KNOWN requires both `maker` and `part_no`. UNKNOWN forbids both and requires all three dimensions. Derive the persisted mode from the pair's presence. |
| `maker`, `part_no` | Trim outer ASCII spaces. Maker 1–48 ASCII letters, digits, spaces, period, ampersand or hyphen. Number 1–64 ASCII letters, digits, spaces, period, underscore, slash or hyphen. Each requires at least one letter or digit. Preserve case and internal characters. No Unicode lookalike conversion. |
| `bore_mm`, `outer_mm`, `width_mm` | All three or none on KNOWN. Required on UNKNOWN and all item replies. Each 0.01–9999.99 mm, decimal point, at most two fractional digits. No exponent, separators, units or automatic rounding. Outside must exceed bore. |
| `share` | Explicit acceptance of the audience and new-unused requirement. Category and condition fixed by this form. |

Apply **maximum three OPEN or HELD requests per buyer** and **five successful posts in the preceding rolling hour per buyer**, counting cancelled and closed posts in that hour. A post at exactly one hour old drops out. A committed replay does not consume another slot. Show a reminder on the form to check active requests before creating a second incident. Independent incidents with identical fields are permitted.

### Response fields

- `action=PASS` takes no other business data and ends that invitation's replies. Require confirmation in the UI. Pass communicates no item or reason.
- `action=ITEM` requires maker, part_no and the three dimensions from the label or checked records, plus `checked` confirming an actual item was checked. Apply [comparison rules](MATCHING_ENGINE.md) before insertion.
- For KNOWN, also require `commit_batch` and integer `ready_in_min` from 0 to 119. Ready time is submission time plus that interval and must be strictly before pickup_by. The commitment covers the entire requested quantity, new unused condition, authority to release, physical separation and extension if selected. For UNKNOWN forbid those extra fields and create only a LEAD.
- Three total posted replies per invitation, counting withdrawn and expired records and PASS. Allow another reply only after prior item expiry or withdrawal while the request remains OPEN. A current reply cannot be edited. Illegal state conflicts are checked before the reply cap.

## Retries and failure contract

Each receipt fingerprints the action, path IDs and canonical business fields with a stable digest, excluding CSRF and operation ID. Look up the actor's operation ID after access checks and before state, quota or deadline checks. Matching successful replay returns the same 303 location, even if it now shows a later outcome. Different valid command for the same key returns 409. Keep the key on validation failure or uncertain acknowledgement. Use a fresh key for a new intent. A lost form requires checking the current list or detail before starting over. Do not auto-submit on reconnect.

| Status | Stable reason shown with recovery text | Contract |
| --- | --- | --- |
| 303 / 401 | SIGN_IN | Unauthenticated full GET redirects to login. Expired session on fragment or protected POST returns 401 if CSRF validation has passed. Clear protected regions. |
| 400 / 413 / 415 | BAD_FORM / TOO_LARGE / FORM_REQUIRED | Malformed structure, body limit or wrong media type. No echoed body. |
| 403 | DENIED or CSRF | Wrong role on a visible object, disabled access, or CSRF failure including on login. Framework CSRF rejection may precede session checks. Reload safely. |
| 404 | NOT_FOUND | Absent, invisible, wrong parent or non-owned reply action. Same outward result. |
| 409 | STATE_CHANGED, OFFER_ENDED, STOCK_BUSY, TOO_LATE or KEY_REUSED | Cancellation receives STATE_CHANGED if the phase differs from the displayed form. Reload and explicitly confirm any held cancellation. STOCK_BUSY is private to the supplier and contains no other request's details. |
| 422 | INVALID_FIELDS, IDENTITY_CONFLICT, SIZE_CONFLICT, LEAD_ONLY or SIGN_IN_FAILED | Re-render with accessible field errors. No account enumeration. Never redisplay password. |
| 429 | LIMIT_REACHED | State whether to wait for a slot or use existing channels. No retry loop. |
| 500 / 503 | UNEXPECTED / RETRY_LATER | Generic page with correlation reference. No traces. Reconcile current state, then retry the same intent if necessary. |

**Examples.** A supplier submits an otherwise complete ITEM with `DX-040/B` for `DX-040/A`. Expect 422 IDENTITY_CONFLICT and no reply. An authorized reviewer selects a still-live LEAD. Expect 422 LEAD_ONLY. Two reviewers submit different eligible holds concurrently. One receives 303, the other 409 STATE_CHANGED. An unrelated organization probing either reply receives 404 regardless of age.
