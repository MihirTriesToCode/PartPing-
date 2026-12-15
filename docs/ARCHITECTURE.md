# Architecture and operations

**Proposal for FR-001–FR-009.** A single server-rendered Django application and one PostgreSQL database. The browser sends intents, the server authorizes and compares, and the database holds commitments. A prepared laptop can run the entire synthetic exercise without internet. There is no existing application to extend.

```mermaid
flowchart LR
    A[Buyer browser] -->|same origin forms and reads| W
    B[Supplier browser] -->|same origin forms and reads| W
    C[Coordinator browser] -->|roster only| W
    subgraph Django
      W[Views, forms and sessions] --> P[Scoped access and read projections]
      W --> D[Business commands]
      D --> M[Comparison and timing rules]
      P --> M
    end
    D -->|atomic writes| DB[(PostgreSQL)]
    P -->|consistent reads| DB
    A -.->|desk call after hold| B
```

## Proposed baseline

| Layer | Choice | Why this fits |
| --- | --- | --- |
| Runtime | Python 3.12 and a supported patched Django 5.2 LTS release | One framework for sessions, validation, templates, ORM, migrations and tests. Use a team-familiar server stack if the skills assumption fails before kickoff. |
| Client | Responsive HTML, local CSS, small browser JavaScript for refresh, countdown and sensitive-screen clearing | Minimal build setup, plain form fallback, no second client-side state machine. |
| Persistence | PostgreSQL 17 and a compatible maintained Psycopg 3 driver | Shared transactional state, explicit locking and checks under real contention. Use the same engine for rehearsals and tests. |
| Hosting | Loopback-only demo on a prepared laptop. Later, one managed web service and managed PostgreSQL in an approved region | Avoid dependency on venue connectivity. Keep the deployment topology small. |
| Integrations | None required for P0. Authorized desk-to-desk call is outside the app | No map token, SMS approval, model API, external login, hosted font or queue in the critical path. |

The official [Django release table](https://www.djangoproject.com/download/), [Python compatibility matrix](https://docs.djangoproject.com/en/5.2/faq/install/) and [database notes](https://docs.djangoproject.com/en/5.2/ref/databases/) support this proposed combination. Confirm maintained patch releases, driver support and host availability at implementation. No versions have been installed or locked here. See [decision trade-offs](DECISIONS.md).

## Boundaries inside the application

| Responsibility | Contract | Failure behavior |
| --- | --- | --- |
| Session and access | Resolve one active identity per request. Apply participant or coordinator scope to lists, actions, target lookup and fragments. | Deny by default. Never rely on hidden buttons. |
| View and form | Parse [HTTP fields](API.md), validate shapes, call a single command or projection and render only allowed data. | Field errors preserve safe input. No success before commit. |
| Domain rules | Pure comparison, timing and state functions consume explicit facts and time. Use the same functions for UI eligibility and command validation. | Return typed reasons. Never substitute approximate identity after failure. |
| Transactional service | Apply [write protocol](DATABASE.md), including roster suspension, quotas and receipt generation. | Roll back on errors. Retry with original key only after reconciliation. |
| Read projections | Materialize a scoped snapshot for a list, detail, roster or timeline. Bound pages and select related facts in batches. | Avoid per-card database requests. A broken refresh cannot authorize a hold. |
| Browser enhancement | Replace only the permitted status region. Use a single in-flight read, preserve focus, hide contacts on uncertainty and show last successful update. | Offer manual reload when connected. Never queue offline mutations. |

## Workflow and notification design

```mermaid
sequenceDiagram
    participant B as Buyer
    participant W as Web app
    participant D as Database
    participant S as Supplier
    B->>W: Publish with audience consent
    W->>D: Save request, invitations and receipt together
    D-->>W: Committed
    W-->>B: Redirect to request detail
    S->>W: Refresh scoped inbox
    W-->>S: Invited request
    S->>W: Physically checked item and timing
    W->>D: Check overlap and record reply
    B->>W: Refresh, compare and attest as reviewer
    W->>D: Lock area, recheck offer and create hold
    D-->>W: Committed
    W-->>B: Reload selected pair and cutoff
    S->>W: Reopen selected hold
    S-->>B: Coordinate by business phone
    S->>W: Report handoff or failure
    W->>D: Close and record actor
```

Invitation rows are the durable inbox. A visible active list or detail requests updates every **15 seconds** and immediately on return to foreground. Stop polling hidden tabs. Treat a refresh taking over five seconds as failed. On failure mark stale immediately, clear contacts, pause risky actions and offer manual retry. Back off to 30 then 60 seconds maximum, resetting on success. Discard responses for an older page or superseded refresh. A closed browser receives nothing. On an OPEN request at least five minutes old with no feasible live offer or live lead, prompt the buyer to keep using existing suppliers. The prompt is computed on read, without a background task. Never infer an SMS delivery or a read receipt.

**Ingestion.** P0 accepts one request and one checked response at a time. Validate shape → preserve identity → compare → validate current authority and time → record facts or return a reason. There is no batch job. FR-010 later adds private recall only. FR-014 would use a proposed UTF-8 CSV template with maker, part number, three explicit mm fields and optional private bin. Start with a 1 MiB and 1,000-row cap. Parse as data, reject formulas, unsupported encodings and missing units, preserve leading zeros, preview row numbers and conflicting duplicates, require owner confirmation and use an organization-scoped import fingerprint. Commit approved rows atomically. Never turn an import date into a shelf check. Native workbooks and image extraction stay outside that pipeline until reviewed.

## Operate and evolve

**Local rehearsal.** Prepare supported dependencies and static assets during the future build. Bind the demo only to loopback. Apply reviewed migrations to a disposable database, load the [synthetic roster](DEMO_PLAN.md), start separate browser profiles and run the smoke path with internet disconnected. Keep secrets and fixture credentials out of the repository. Record compatible versions and actual run commands when verified. Never run a destructive reset against a shared environment.

**Later deployment.** After [pilot gates](SECURITY.md), provision one restricted database and one web service with a supported production application server, managed TLS and local static assets. Separate environments and credentials. Back up before migrations, test restore, migrate once per release and check login, scoped read, write and expiry in staging. Monitor a non-sensitive readiness check from the hosting environment. Stop traffic on failed migration. Roll back the web release only against a compatible schema. On data uncertainty, freeze writes and reconcile physical holds before restoring service.

**Observability.** Record correlation ID, route template, result code, elapsed time, lock wait and error class. Keep actor references in the protected command record, never log form bodies. Group 409 conflicts separately from 5xx faults. During rehearsal inspect failed polls, p95 latency, unmatched invitations and failed holds. Repeated failures require a visible degraded state and phone fallback. A database outage cannot create an offline promise.

**Costs.** Local planning assumption is zero incremental provider spend given a suitable laptop and existing internet for setup. Hardware, staff time and telephone costs are real dependencies. For a later monthly budget sum web compute, database, storage, backups, egress, monitoring, domain and any opt-in messages at quoted local rates. A sample planning allowance of USD 15 for web, USD 25 for database and USD 10 for storage and logs gives USD 50 per month before tax, usage overages and support. These are hypothetical budget inputs, not prices or availability claims. Obtain quotes and spending approval before provisioning.

**Scale triggers.** Ten continuously visible screens polling every 15 seconds generate about 0.67 refreshes per second on average. Count tabs, measure burst latency and watch lock wait. At sustained p95 write-lock wait over 200 ms or failed NFR-003, inspect query plans and transaction length first. Split locks by supplier and request only with replay, suspension and quota race tests. If polling dominates load, measure adaptive refresh before adding a push channel. If reach is poor, recruit or change notification practice before enlarging infrastructure. Explicit cross-area consent precedes FR-021.
