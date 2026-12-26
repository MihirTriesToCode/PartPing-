# PartPing

Hyperlocal, urgent industrial spare-parts marketplace for factories, dealers, and repair shops in Nagpur (Hingna MIDC, MIHAN, Butibori, Kalmeshwar).

## Stack
- Next.js 14 (App Router) + TypeScript + Tailwind CSS
- Supabase (Auth, Postgres + PostGIS, Realtime, private Storage)
- Gemini Vision API (server-side only, `/api/extract` and `/api/verify`)
- Firebase Google Sign-In bridged into Supabase via `signInWithIdToken`

## Setup
1. Copy `.env.example` to `.env.local` and fill in your Supabase, Gemini, Firebase, and `HUB_PIN` values.
2. Apply migrations `supabase/migrations/0001_*.sql` through `0011_contract.sql` in order, then `supabase/seed.sql`.
3. Run `npm install && npm run dev`.

## Privacy model (double-blind)

Because suppliers and buyers in an industrial estate may be direct competitors, **neither side learns the other's identity, phone number, contact name, address, location, industrial area, or stock list**. Only the platform (`service_role`) sees identities.

- **Aliases:** Buyers appear only as sequential opaque codes (`PP-0001`, `PP-0002`, …). Suppliers appear as per-request labels (`Supplier A`, `Supplier B`, …) assigned by trigger.
- **Coarse bands:** Exact distances and ETAs are never exposed. Distances are bucketed into `<5 km`, `5-10 km`, and `10+ km`; ETAs are rounded up to 15-minute increments; reach counts are returned only as `none`, `few`, or `several`. Market Pulse (`/nearby-stock`) displays category coverage only when **3+ distinct orgs** stock that category.
- **Neutral hub handover:** On acceptance, the platform creates an `order` assigning a neutral pickup hub minimizing combined travel distance and generates two separate 6-digit codes (`dropoff_code` for the supplier, `collect_code` for the buyer). Staff advance orders at `/hub` (protected by `HUB_PIN`).
- **Private photos:** `POST /api/photo/upload` validates magic bytes (JPEG/PNG/WebP, max 4 MB) and re-encodes via `sharp` to strip **all EXIF/GPS metadata** before storing under a random UUID in private buckets (`drafts` / `part-photos`). `GET /api/photo/[requestId]` checks `can_view_request_photo` and redirects to a 60-second signed URL with `Cache-Control: private, no-store`. Supplier verification photos (`/api/verify`) are never returned to buyers.
- **Free-text scrubber:** `public.scrub_contact_info(text)` (mirrored in `lib/utils/scrub.ts`) replaces phone numbers (7+ digits allowing spaces, dashes, `+91`), emails, URLs, and `@handles` with `[hidden]`.
- **Database lock-down:** Base tables (`organizations`, `listings`, `requests`, `request_targets`, `responses`, `orders`) allow owner-only reads. All cross-org flows go through `SECURITY DEFINER` RPCs deriving the caller via `current_org_id()` (`REVOKE ALL ... FROM PUBLIC, anon`). Realtime broadcasts only sanitised `request_events` (no org IDs) and own-org `request_targets`.
- **Audit script:** Configure `AUDIT_BUYER_EMAIL`/`PASSWORD` and `AUDIT_SUPPLIER_EMAIL`/`PASSWORD` in `.env.local` and run:
  ```bash
  npm run audit:anonymity
  ```

### Honest limits
- **Small-area context leaks:** In very small industrial clusters or for rare one-off spare parts, a competitor may still infer who posted or responded from the part itself.
- **Simulated payments:** `demo_pay` simulates escrow (`pending` → `held` → `released`); no real payment gateway is wired yet.
- **Manually staffed hubs:** The neutral relay hubs are fictional/demo desks operated manually via `/hub` using `HUB_PIN`.
