# Access, privacy and abuse controls

**Threat model.** The parties may be competitors. A legitimate user can probe identifiers, falsify urgency, infer purchasing needs or misuse a contact. A shared shop terminal can retain an old session. A coordinator can make mistakes. An invited roster reduces exposure but cannot certify stock, company authority or fitness for use. P0 is a local synthetic demo. Real operation requires the gate below.

## Authority and roles

Pre-provision individual framework accounts with one Access row. Use separate accounts for operators and coordinators. Participant roles are MEMBER and REVIEWER. Both can request and supply for their organization. Only REVIEWER can hold for that organization. No general access implied by employment, a guessed UUID or a framework staff flag. Check the specific relationship for every page, fragment and command, including receipt redirects. Deny by default. Scope objects before distinguishing state errors. See [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

| Operation | Buyer MEMBER | Buyer REVIEWER | Invited organization member or reviewer | COORDINATOR | Outsider |
| --- | --- | --- | --- | --- | --- |
| Create a request for own desk | Yes | Yes | Yes, as a separate buyer | No | No |
| Read this request | Buyer view | Buyer view | Invitation view | No | No |
| Submit an item, pass or withdraw | No | No | Own invitation only | No | No |
| Select reviewed offer | No | Yes | No | No | No |
| Cancel request | Yes | Yes | No | No | No |
| See business contacts | During HELD | During HELD | Only selected desk during HELD | No | No |
| Report collection or failure | No | No | Selected desk during HELD | No | No |
| View roster and suspend | No | No | No | Own area only | No |

An outsider includes uninvolved participants. Disabled organizations and inactive accounts cannot use business views even with an old session. Permit logout. A coordinator cannot promote users, inspect negotiations or export contacts. The technical custodian with deployment or database access is a separate privileged trust boundary. Do not enable a general-purpose admin console in the demo.

## Field-level disclosure

- **Buyer team** sees its own requests, original number of desks routed, its own team actions, and supplied alias, zone, declared item fields, response kind, relevant times and current state for actual responses. No list of silent suppliers. Report passes as an anonymous count only. No supplier staff names or other demands.
- **Invited desk** sees the buyer alias and zone, urgency, requested fields, quantity, creation and cutoff, and only its own reply details. It has no counts, rankings, response identifiers or timing for rival replies. For a non-selected desk show only “Closed to this desk” and any release of its own promise when access to further action ends. Omit the winner, internal reason and any later outcome. Use the same projection in history. Never leak an unredacted timeline via HTML attributes or fragments.
- **Selected pair** sees one another's business number only on the full live HELD detail. Limit disclosure to the two organizations. Fetch it only after current eligibility is established. On the supported script-enabled display clear contacts at cutoff, on a hidden or stale page, or on detecting closure or session loss. The server checks the current state at each read. A previously loaded page without scripts cannot clear itself. Require refresh to redisplay. Contacts previously read or copied cannot be revoked. Coordinate exact address, terms and access off-platform.
- **Coordinator** sees [roster fields](API.md) and action success. No commercial histories. **Operator diagnostics** use redacted records only. Aggregate rehearsal counts from the synthetic database under technical custody. No participant analytics endpoint.
- **All** must see an audience notice before sending. Alias and urgency may identify an incident even in a small group. No free-form breakdown descriptions, plant names in markings, personal numbers, drawings, prices, location traces or inventory uploads. Structured fields cannot prevent deliberate disclosure. Teach that risk during onboarding. Use existing private channels if disclosure is unacceptable.

## Engineering controls

| Risk | P0 requirement | Verification |
| --- | --- | --- |
| Stolen session or shared terminal | Use framework password hashing and database sessions, unique demo credentials delivered separately, logout invalidation and a proposed 8-hour absolute session. No session token in URLs or local storage. Clear sensitive regions on history restore until refreshed. | T01, T02 |
| Forged or replayed command | Require CSRF on each POST, same-origin forms, authorization and anti-duplicate receipt. Reject supplied ownership or role. No permissive cross-origin access. | T04, T17 |
| Inference by object ID | Scope parent, child and nested actions before rendering or comparing. Use uniform missing-object responses. Never embed a hidden unauthorized action payload. | T02, T16 |
| Markup, unsafe queries or oversized data | Bound every field and body, use parameterized ORM queries, quoted and escaped template outputs and text-only insertion. No rich text, arbitrary links, unsafe HTML or uploads. | T03, T17 |
| Spam, fake stock or inflated urgency | Closed accounts, [posting and reply caps](API.md), supplier attestations, ability to withdraw, named incident owner and suspension. No guarantee against collusion. | T07, T16, T17 |
| Operational leak | Private no-store responses, no third-party scripts, no framing, no referrer leakage, debug off for presentation. Exclude credentials, bodies, tokens, phones, part details and raw query strings from logs and traces. | T14, T17 |
| Corruption or double commitment | Use the [transaction contract](DATABASE.md) on every writer. No direct edits to rescue a demo. | T10–T12, T18 |

Follow [Django authentication](https://docs.djangoproject.com/en/5.2/topics/auth/default/), [Django security guidance](https://docs.djangoproject.com/en/5.2/topics/security/) and [OWASP logging exclusions](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html). Keep secret material outside version control. Any HTTP-only rehearsal exception is confined to a loopback host with synthetic accounts and data. Reject network exposure of that configuration.

**Incident handling.** A participant uses the agreed coordinator channel and gives the request reference privately. The coordinator checks against an independent roster contact, suspends on credible compromise and asks involved parties to reconcile outstanding physical promises. The technical custodian restricts access, preserves minimal audit facts, invalidates affected sessions and checks what had already been displayed. No bulk disclosure of the complaint. Resume only after independent verification and documented remediation. Suspension never silently restores access.

## Before any real pilot · FR-019

These are release gates for a subsequent phase, beyond the hackathon demo.

1. Obtain written participation, purpose and audience agreement. Verify each business, nominated reviewer, sanctioned desk contact, right to release stock, collection protocol and after-hours escalation out of band. Review applicable privacy, safety, commercial and retention obligations with qualified local owners. Do not claim regulatory compliance from this design.
2. Deploy behind managed HTTPS, enforce allowed hosts, secure HttpOnly session cookies, appropriate SameSite policy, CSRF protection, restricted database access, secret rotation, privileged MFA and verified account recovery. Add tested account and network login throttling with recovery and no account enumeration. Review the [deployment checklist](https://docs.djangoproject.com/en/5.2/howto/deployment/checklist/) and [authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html).
3. Agree on retention and a deletion owner. Proposed starting limits for review are 30 days after closure for identifiable request records and receipts, 14 days for redacted operational logs and 30 days for backup rotation. Keep contact records only while participation is authorized. Test expiry, account removal, backup aging and restoration without reviving disabled accounts. Demo data stays isolated and is discarded after the event.
4. Test revocation during active holds, incident reporting, recovery from backup, operator access review and the failed-contact drill. Agree on staffed hours, which parts and uses are permitted, who verifies procurement and who reconciles disputes. Stop at synthetic exercises if any gate fails.
