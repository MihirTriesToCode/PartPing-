# Instructions for contributors and coding agents

## Current mandate

PartPing is a Next.js and Supabase marketplace for industrial surplus and urgent sourcing. Read [implementation status](docs/IMPLEMENTATION_STATUS.md) before applying earlier plans. Preserve explicit buyer review, physical stock checks and the distinction between pickup readiness and delivery arrival. Do not implement during a documentation-only task.

Act as a direct, rigorous engineering partner. Challenge unsound assumptions and explain costs. Inspect relevant files, existing changes, project conventions, versions and dependency manifests before editing. If a claim cannot be verified from the repository, say “I cannot confirm this from the current codebase.” Check official sources before relying on external behavior. Never invent APIs, commands, configuration, results, user research or operational evidence.

## Reading order

1. [README](README.md) for status and ownership, then [PRD](docs/PRD.md) for the problem, IDs, scope and business rules.
2. [Decisions](docs/DECISIONS.md) and [implementation plan](docs/IMPLEMENTATION_PLAN.md) for assumptions, dependency order and cuts.
3. [User flows](docs/USER_FLOWS.md) and [UI/UX](docs/UI_UX.md) for user intent, wording and recovery.
4. [Architecture](docs/ARCHITECTURE.md), [database](docs/DATABASE.md), [matching](docs/MATCHING_ENGINE.md), [security](docs/SECURITY.md) and [HTTP contracts](docs/API.md) before touching a feature. Reconcile all five for any change affecting state or disclosure.
5. [Edge cases](docs/EDGE_CASES.md), [testing](docs/TESTING.md) and [demo plan](docs/DEMO_PLAN.md) for failure handling and proof.

Use the PRD IDs in work descriptions and test names or test documentation. Read the original priorities as a planning baseline. The current scope includes public surplus and supplier-managed delivery.

## Architecture and layout

Use the existing Next.js App Router, React, TypeScript, Tailwind and Supabase clients. Inspect package.json and the lockfile before changing dependencies.

| Location | Responsibility |
| --- | --- |
| `app/` | Pages, layouts, authentication callback and API routes |
| `components/` | Shared UI, forms and navigation |
| `lib/` | Supabase types, environment, client boundaries, draft handling and utilities |
| `supabase/migrations/` | Ordered schema, role permissions and transactional RPCs |
| `supabase/tests/` | Database regression checks |
| `docs/` | Current status and historical plans |

Keep these as logical boundaries. Avoid generic repositories, new services or extra packages for simple local rules. Do not assume any path, entry point or script exists until verified.

## Implementation discipline

- Identify the requirement, business invariant, affected role, failure mode and acceptance test before editing. Trace the existing path from input to transaction, projection and browser. Preserve unrelated user work. Keep diffs focused. Do not reformat unrelated files, discard changes, introduce destructive resets or overwrite a shared database.
- Prefer project formatters and existing naming. Use typed Supabase contracts, PascalCase React components and descriptive TypeScript functions. Keep views small, templates presentation-only and rules independently testable. Explain non-obvious invariants in comments.
- Use timezone-aware UTC storage, explicit IST display, decimal measurements, integer counts and one authoritative decision instant inside the relevant database transaction. Never use browser time, floats for measurements, a scheduled cleanup or a cached page as permission to commit.
- Derive area, organization and role from the session. Scope parent and child IDs. Authorize every list, detail, fragment, command and replay. Use CSRF protection, escaped markup and allowlisted input. Keep contacts out of fragments, logs, list views, fixtures with real data and inactive holds.
- Enforce strict marking comparison, physical attestation and buyer review independently. A LEAD cannot be selected. Never infer an engineering approval from similarity, shelf availability, AI output or a prior successful handoff. A held batch is no permission to install.
- Follow the current [transaction contract](docs/IMPLEMENTATION_STATUS.md) and review relevant [planning invariants](docs/DATABASE.md). Use atomic RPCs for multi-table operations. Do not update records through an alternate admin path. Never perform network I/O inside the lock.
- Translate expected Supabase failures into actionable messages. Roll back on faults, preserve safe form values, log a correlation reference and provide an actionable recovery path. Never mask a fault with a simulated success. No automatic offline writes or unbounded retries.
- Add a dependency only after showing the gap, checking a built-in or already approved option, validating official support, license, maintenance and security, and documenting the trade-off. Use the chosen environment's reproducible dependency records. No unrelated upgrades, hosted services, external data sharing or paid resources without authorization.

## Feature workflow and definition of done

1. Recheck the applicable task instructions and working tree. Choose the smallest end-to-end slice consistent with the dependency plan. Record material assumptions before coding.
2. Turn the acceptance criteria and at least one rejection case into tests. Add migration safety, tenant isolation, replay and race checks whenever relevant. Test locking against PostgreSQL with independent transactions. A mock database cannot prove commitment safety.
3. Implement the minimal change through the existing authorized path. Review server-side input, UI state, error mapping, disclosure, timeline and recovery together.
4. Run the relevant verified checks. Before a P0 release run T01–T21, including multi-profile, narrow-screen, contact redaction, boundary time and interruption scenarios. State which checks actually ran and what remains unverified. Never report a planning check as an application test.
5. Review the diff for secrets, unintended dependencies, broad permissions, data-loss risks and extraneous files. Update every affected contract, requirement, test and demo in the same change. Record decision changes in [Decisions](docs/DECISIONS.md). Add setup and run instructions only once actually verified.
6. A slice is done when it satisfies its IDs, passes the relevant checks, preserves other workflows, has a documented recovery path and leaves no known disclosure or compatibility bypass. Report residual risk, changes and evidence. Failed safety gates block claims of readiness.

## Conflicts

Follow applicable higher-priority instructions and the latest explicit user scope. Use the [document ownership map](README.md) for details. A scenario or fixture cannot override a business rule. If documents conflict, identify the affected IDs, prefer the interpretation that preserves safety and privacy, and reconcile the documents together. For an unresolved decision about authority, real data, destructive operations or physical safety, stop that affected path and ask the owner while advancing independent work. For ordinary ambiguity, record an assumption, its impact and how to validate it.

Do not initialize frameworks for planning, fabricate measured outcomes, weaken authorization for a demo, deploy publicly, contact participants or seed real business data without explicit scope and the appropriate release gates.
