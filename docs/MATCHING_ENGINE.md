# Matching and review

**Scope** · FR-002–FR-006. The search in P0 asks a small set of relevant people. There is no searchable shared stock table. Matching compares a submitted candidate with one demand. All thresholds below are proposed operating defaults, subject to the tests in [Decisions](DECISIONS.md).

## 1. Find the right desks

On publish, select active organizations in the buyer's area with `receives_bearings` enabled, excluding the buyer. Require at least one active MEMBER or REVIEWER there. Create one Invitation per organization regardless of user count. No prior listing, reply history, distance threshold or name similarity is required. Do not expand the audience if nobody answers. Scope stays fixed for this request. A new organization cannot read yesterday's invitations.

An invitation means **routed**. It says nothing about viewing or stock. Show the initial organization count to the buyer. Within the active supplier inbox sort own commitments first, then STOPPED before AT_RISK, then pickup_by, created_at and request UUID ascending. The urgency label is buyer-declared. Never let urgency override a comparison or approval gate.

## 2. Preserve identity

The request uses a category control labelled “Bearing” with optional local help text. A local name is not a part identifier. Ask for the maker and **complete** number including suffixes or let the buyer explicitly choose “Number unknown”. See [input contract](API.md) for the accepted alphabet and bounds.

| Representation | Rule | Allowed use |
| --- | --- | --- |
| Display and comparison text | Strip leading and trailing ordinary spaces. Preserve internal spaces, zeros, punctuation and case. Compare maker and part_no separately for literal equality. | Gate an identified offer. A false negative is preferable to silently stripping a distinguishing suffix. |
| Measurement triple | Parse base-10 mm exactly to at most two fractional digits. Compare bore, outside diameter and width numerically in that order. No tolerance, rounding or inferred units. | Reject any conflict with supplied dimensions. Equivalent decimal formatting compares equal. |
| Stock collision key | Uppercase ASCII part_no and retain only letters and digits. Scope by supplier organization. Ignore maker here deliberately. | Block overlapping promises even across some punctuation or maker spelling changes. Never use for identity, merging or substitution. |
| Future private hint | Curated aliases or approximate spelling in the supplier's own saved rows, with raw values alongside. | Recall only. User must re-enter or check fields. Never widen the live audience. |

**Trade-off.** A conservative stock key can block two independent products from the same desk. Wait for release or use existing channels. A second spelling with different letters can still bypass the check. Physical segregation remains necessary. Preserve raw markings on both sides for the reviewer.

## 3. Decide what a reply means

Evaluate server-side on reply and again on hold. Inputs from the store describe the label it checked. Do not prefill the supplier's identity fields with the requested code.

| Request | Store submits | Decision | Commitment |
| --- | --- | --- | --- |
| Any open invitation | Pass | PASS, no item fields | None |
| Known maker and number | Different maker, number, suffix, case or any requested dimension | Reject with field reason. Allow correction from evidence or pass. | None |
| Known maker and number | Both exact, all requested dimensions match, store supplies full dimensions even when buyer omitted them | OFFER only with fresh physical, quantity, condition, authority and timing attestations | Short set-aside |
| Unknown maker and number, full dimensions | Full labelled candidate with equal dimensions | LEAD, labelled “Identity unknown · investigate only” | None |
| Unknown with conflicting dimensions, malformed data or missing store markings | Incomplete or incompatible input | Reject, no approximate fallback | None |

An identified match with no buyer dimensions must display “Buyer dimensions missing” beside the supplier's values. Omitted fields are never treated as verified. Different material, internal clearance, application, tolerance, authenticity or condition may remain unresolved even when every stored value agrees. These examples describe missing evidence, not engineering acceptance rules.

**Review gate.** Only the buyer's designated REVIEWER can select. Show both sets of fields, source of independent evidence, the current offer clock and proposed pickup timing. Require explicit review against the buyer's approved records and a feasible, authorized pickup. Block on doubt. A LEAD requires independent identification followed by cancellation and a new known request with fresh supplier confirmation. Never copy an unverified suggestion into an approved field. Even a held item remains subject to site inspection and engineering approval before use.

## 4. Rank actionable offers

Use a transparent two-zone planning estimate for the demonstration. Same zone means 5 minutes, opposite zone 15 minutes, symmetric. These are synthetic assumptions. No GPS, live traffic, precise route or dispatch guarantee. Show both zone and ready time. A desk supplies minutes until the item can be handed over, including internal release time.

1. Derive the effective state using [lifecycle rules](DATABASE.md). Only live OFFER rows enter the selectable list. Show LEAD separately, ordered newest first then reply UUID. Move other responses to history.
2. For each offer estimate pickup as `max(ready_at, server_now + zone_travel)`. The buyer can travel while the store prepares. Use the same server instant for all offers. Label this as collection at the supplier, excluding return travel.
3. Sort by estimated pickup ascending, then ready_at, submitted_at and reply UUID ascending. Show a plain reason for the first result. Never display a fit percentage or choose automatically.
4. When estimated pickup is at or beyond pickup_by, label “Likely too late”. Keep visible after feasible offers, block selection and ask the buyer to re-plan outside the request. Recalculate at hold time. An estimate inside the window still requires human confirmation. No ETA gate on LEAD.

**Worked example, entirely synthetic.** At 10:00 IST an EAST buyer can collect by 10:45. A nearby EAST desk is ready at 10:28, so estimated pickup is 10:28. A WEST desk is ready at 10:04, so estimated pickup is 10:15. The WEST desk ranks first. If the decision window has already closed, the result drops out regardless of ETA. A supplier offering `DX-040/B` against `DX-040/A` is rejected before ranking. These strings do not describe real compatibility.

## 5. Where automation stops

Deterministic comparison covers the small structured input set and makes errors explainable. No model, embedding store or external inference is required. If private paper transcription later proves costly, FR-020 could extract candidate strings and units from consented, cropped label images. Evaluate against manually transcribed examples, track errors on individual suffixes, flag uncertainty, require owner confirmation on every field, and discard drafts per the agreed retention policy. Missing confidence, model failure or unavailable service leaves the manual form usable. Extraction cannot attest stock, decide suitability or suggest an approved substitute. FR-016 needs a separate engineering-governance decision.
