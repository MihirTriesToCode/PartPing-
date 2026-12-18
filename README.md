# PartPing

**Line stopped. Part missing. Find it in minutes.**

PartPing is a hyperlocal, two-sided network for factories, dealers and repair shops in Nagpur's industrial belt (Hingna MIDC, MIHAN, Butibori, Kalmeshwar). When a machine stops because one small part is missing, a maintenance engineer snaps a photo of the part, and PartPing finds out which nearby shops have it, without anyone having to maintain an inventory system first.

Built for **Junction 2027**, problem statement: *The Missing Spare Part*.

- **Live app:** https://partping-android-aab3f.vercel.app
- **Android app:** [`android/release/PartPing.apk`](android/release/PartPing.apk) (Android 10+)

---

## The problem

A production line can stop for hours because of a bearing, belt, sensor or valve that costs a few hundred rupees. Very often, the same part is sitting unused in a stockroom or dealer shop a few kilometres away. Neither side knows about the other.

Most local factories track stock on paper or in spreadsheets, so a conventional "upload your inventory and search it" catalogue will not be adopted. Urgency also matters: a part found tomorrow may be too late.

## Our approach: ask the neighbourhood, don't build a catalogue

Most solutions start with inventory: get every dealer to list everything, then let buyers search. That depends on data that does not exist and on dealers who have no reason to maintain it.

PartPing flips this around. It is **demand-driven**:

1. **Snap, don't type.** The engineer photographs the part. A vision model reads the label and shape and fills a structured spec sheet (brand, model, bore, length, ratings). Manual entry is always available.
2. **Ping, don't search.** The request goes straight to nearby shops, ranked by who is most likely to have the part (stock match first, then category match, then distance).
3. **One-tap response.** A dealer replies "Have it" with price, quantity, sell or lend, and an ETA, in two taps on a phone.
4. **The catalogue builds itself.** Every response can add the part to the responder's stock, so the local catalogue grows from real transactions instead of a data-entry chore.

| | Typical catalogue marketplace | PartPing |
|---|---|---|
| Needs inventory data first | Yes | No, works on day one |
| Buyer effort | Know the exact part number, search and filter | Take one photo |
| Who does the work | Buyer browses listings | Nearby shops are alerted |
| Speed | Hours to days | Minutes |
| Dealer effort | Maintain listings | Tap "Have it" |
| Locality | National, any distance | Radius-based, hyperlocal |
| Account model | Buyers and sellers are separate | One organisation account can both request and sell |

---

## Features

**Requesting a part**
- Guest-first: try the full request flow without an account. Sign-in happens only when you send the request, and your draft is restored afterwards.
- Photo identification with Gemini vision, with a manual entry fallback
- Per-category spec sheet (bearings, belts, valves, sensors, motors, fasteners, electrical, other)
- Urgency levels: Critical (line down), Today, This week
- Configurable search radius and industrial-area selection
- Live request tracking with responses arriving in real time

**Responding and selling**
- Realtime incoming-request inbox with urgency, distance and match reason (stock match or category match)
- "Have it" sheet: price, quantity, sell or lend, ETA, note, and "add to my stock"
- My Stock: manage listings
- Nearby stock: a read-only directory of what shops near you hold (no contact details)

**Trust and privacy**
- Contact numbers stay hidden until a request is accepted; then both sides can call or message on WhatsApp
- Indian mobile number validation
- Row Level Security on every table
- Junk-photo rejection (people, scenery, documents are refused and never attached to a request)
- File-type and size checks and rate limiting on the AI endpoint

**Platform**
- Responsive web app (mobile and desktop) with an industrial "work order" design language
- Android app (Trusted Web Activity wrapper) in `android/`

---

## How it works

```
Engineer snaps photo
        |
        v
/api/extract  ->  Gemini vision  ->  { name, category, specs, confidence }
        |                              (rejects non-parts, never invents brands)
        v
Editable spec sheet  ->  Send request (login prompt only here for guests)
        |
        v
find_nearby_orgs()  (PostGIS: radius filter, stock match > category match > distance)
        |
        v
Dealers' Incoming inbox (Supabase Realtime)  ->  "Have it" (price, qty, sell/lend, ETA)
        |
        v
Requester sees responses live  ->  Accept  ->  contacts revealed  ->  pickup
```

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS, shadcn/ui |
| Database | Supabase Postgres with PostGIS for geo queries |
| Realtime | Supabase Realtime (requests, targets, responses) |
| Security | Postgres Row Level Security, server-only API keys |
| Auth | Supabase email auth; Google sign-in via Firebase, exchanged for a Supabase session |
| AI | Google Gemini vision (structured JSON output), called only from server routes |
| Storage | Supabase Storage (part photos, guest drafts) |
| Hosting | Vercel |
| Mobile | Android Trusted Web Activity |

## Project structure

```
app/                 Next.js routes (marketplace pages, auth, API routes)
components/          UI components (layout, auth gate, request flow, sheets)
lib/                 Supabase clients, Gemini vision, helpers
supabase/migrations/ SQL migrations 0001-0008 (schema, geo functions, RLS, RPCs)
supabase/seed.sql    Demo organisations and stock around Nagpur
android/             Android wrapper and signed APK
```

---

## Run it locally

**Prerequisites:** Node.js 18+, a Supabase project, a Gemini API key, a Firebase project (for Google sign-in).

```bash
git clone https://github.com/MihirTriesToCode/PartPing-.git
cd PartPing-
npm install
cp .env.example .env.local   # then fill in the values below
```

**Environment variables** (see `.env.example`):

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | From Supabase project settings |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only. Never expose to the client |
| `GEMINI_API_KEY` | Server only |
| `GEMINI_MODEL` | A model ID such as `gemini-3.5-flash-lite` (use the ID, not the display name) |
| `GEMINI_THINKING_LEVEL` | Optional. Leave empty unless your model supports it |
| `DEMO_MOCK_VISION` | Keep `false`. Only for offline UI work |
| `NEXT_PUBLIC_FIREBASE_*` | Firebase web config for Google sign-in |

**Database:** in the Supabase SQL editor, run the files in `supabase/migrations/` in order (`0001` to `0008`), then `supabase/seed.sql`. Run `NOTIFY pgrst, 'reload schema';` afterwards.

**Auth settings:**
- Supabase: Authentication, URL Configuration: set the Site URL and add `<your-domain>/auth/callback` as a redirect URL. Enable the Google provider with the Firebase web client ID and turn on "Skip nonce checks".
- Firebase: add your domain under Authentication, Authorized domains.

```bash
npm run dev          # http://localhost:3000
npm run typecheck
npm run build
```

**Deploy:** import the repo into Vercel, add the same environment variables, deploy, then add the Vercel domain to Firebase authorized domains and Supabase redirect URLs.

---

## Roadmap

These are not built yet:

- WhatsApp bot and voice-note requests, so engineers can ping without opening an app
- Marathi and Hindi interface
- Dealer verification and ratings
- Runner and delivery coordination for pickup
- Learning from past matches to rank responders better
- Spreadsheet and photo import for dealers' existing stock lists
- Expansion from one industrial area to the whole city and other industrial clusters

## Built By Team Orion

Sanskar Dwivedi (Android app and deployment)
Prasanna Lohe (Authentication and Bug testing)
Mihir Chourasia (UI/UX and Database)

## Acknowledgements

Built for Junction 2027. Thanks to the organisers for a problem rooted in a real, local pain point.

<img width="357" height="798" alt="Screenshot 2026-12-18 211435" src="https://github.com/user-attachments/assets/54a6117c-2739-41b1-a0ec-200cecd3164f" /><img width="1886" height="1078" alt="Screenshot 2026-12-18 211547" src="https://github.com/user-attachments/assets/c585e49d-c25c-4523-a578-f583a662a164" />
<img width="1897" height="1078" alt="Screenshot 2026-12-18 211353" src="https://github.com/user-attachments/assets/6c4f7a28-ec6d-4702-85ed-b667d6ef3348" />
<img width="361" height="798" alt="Screenshot 2026-12-18 211645" src="https://github.com/user-attachments/assets/979f01ba-5b4d-486a-b820-8b8137308b92" />
