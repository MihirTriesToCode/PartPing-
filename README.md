# PartPing

Find industrial spares around Nagpur. Publish excess stock, request a quote from a particular supplier, or ask nearby organizations for help. Suppliers quote for buyer pickup or delivery using their own transport. The buyer checks the part and terms, accepts one quote, coordinates by phone and confirms receipt.

## Run locally

Use the checked-in lockfile. This branch was checked with Node 24 and npm 11.

1. Run `npm ci`.
2. Run `npm run dev -- --hostname 127.0.0.1 --port 3117` and open [PartPing](http://127.0.0.1:3117).
3. Without public Supabase configuration, development mode shows eight labeled sample listings for search, zone selection, filters and detail dialogs. No requests are sent. Live query failures never substitute sample results.

## Connect a development backend

Use an isolated Supabase project with PostGIS, Auth, Storage and Realtime. Apply [migrations](supabase/migrations/) in numerical order through 0010. From 0007, apply 0008 (upstream table grants), 0009 (marketplace transactions and permission restrictions) and 0010 (stock availability). Coordinate the client rollout with 0009 because it replaces direct writes and the old acceptance signature. Never rerun 0008 on its own after 0009. That would reopen direct writes.

**Earlier PR databases** may already have `0008_marketplace_fulfillment` or `0009_stock_availability`. Those migrations now have different numbers. Check migration names and schema before upgrading. Use a fresh isolated database for testing or reconcile the history and permissions with the database owner. Do not replay the renamed migrations or modify a shared database without a reviewed backup and rollout plan.

Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in ignored `.env.local` per [.env.example](.env.example), then restart. Configure the auth callback for the chosen local origin. Manual entry does not need a Gemini key. Keep any server secrets outside the browser. The original photo feature uses public draft storage and an external model. Use synthetic data only.

[Seed data](supabase/seed.sql) is optional and ownerless. To test a real exchange, sign in with two separate test accounts and complete organization setup for each. In one profile publish an item under **My stock**. In the other, open its catalog card and request a quote. Use **Incoming** in the first profile to confirm a batch and select a handoff method. Use **My requests** in the second to review, accept and confirm receipt. For delivery, agree on the precise gate and arrival time by phone.

For Google sign-in, set the public Firebase configuration from [.env.example](.env.example) and configure Supabase Auth to accept the Google ID token from the Firebase popup. Protected routes require a Supabase session. Users with only the old Firebase cookie need to sign in again.

## Verification and boundaries

Run `npm run typecheck`, `npm run lint` and `npm run build`. Run [marketplace.sql](supabase/tests/marketplace.sql) via psql on an isolated migrated test database. See [implementation status](docs/IMPLEMENTATION_STATUS.md) for the current contract, actual local checks and gaps. No production deployment or real-world trial is implied.

The initial planning package used the working name SpareRelay, assumed Django and described a narrower bearing-only pilot. The actual GitHub repository uses Next.js, Supabase and multiple categories. The implementation status takes precedence over those historical assumptions.

## Original planning index

These documents preserve the original design rationale and planned tests. Read the status document first.

| Document | Authoritative content |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Contributor workflow, conventions, constraints and definition of done |
| [PRD](docs/PRD.md) | Problem analysis, user stories, scope, FR priorities, BR business rules, NFR targets and metric definitions |
| [Decisions](docs/DECISIONS.md) | Alternatives, status of decisions, assumptions, impacts and validation owners |
| [User flows](docs/USER_FLOWS.md) | Cross-organization journeys F1–F5 and manual recovery |
| [UI and UX](docs/UI_UX.md) | Navigation, screens, copy, accessibility and stale-state handling |
| [Architecture](docs/ARCHITECTURE.md) | Technical baseline, component responsibilities, ingestion, delivery, operations and costs |
| [Database](docs/DATABASE.md) | Entities, invariants, transitions, release times, concurrency and receipts |
| [Matching engine](docs/MATCHING_ENGINE.md) | Identity comparison, routing, collision key, timing and ranking |
| [API](docs/API.md) | HTTP forms, routes, input bounds, response semantics and error codes |
| [Security](docs/SECURITY.md) | Roles, field disclosure, incident handling and pre-pilot requirements |
| [Edge cases](docs/EDGE_CASES.md) | Failure scenarios E01–E24, release priority and residual exposure |
| [Testing](docs/TESTING.md) | Planned checks T01–T21 and acceptance evidence |
| [Implementation plan](docs/IMPLEMENTATION_PLAN.md) | Work packages W0–W8, budget, dependencies and cut order |
| [Demo plan](docs/DEMO_PLAN.md) | Synthetic fixtures, presentation, fallback and pilot decision criteria |

**Reading the status labels.** The brief supplies the problem and constraints. P0 is the proposed hackathon scope. P1 is optional. P2 and P3 need subsequent decisions. Assumptions A-01–A-09 require validation. All target numbers, times, costs and scenarios are planning inputs unless later replaced with dated evidence.
