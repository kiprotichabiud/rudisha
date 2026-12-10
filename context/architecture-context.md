# Architecture context

**DECIDED** = confirmed. **PROPOSED** = default to confirm before large work depends on it.

## Stack
| Layer | Technology | Status |
|---|---|---|
| Language | TypeScript, `strict: true` | DECIDED |
| Framework | Next.js 16, App Router | PROPOSED (implied by Clerk + shadcn) |
| Styling and UI | Tailwind + shadcn/ui | DECIDED |
| Auth | Clerk | DECIDED |
| Database | PostgreSQL | DECIDED |
| ORM | Prisma 7 (URL in `prisma.config.ts`, `prisma-client` generator, `@prisma/adapter-pg`) | DECIDED |
| Scheduled jobs | Hourly matcher (Trigger.dev or Postgres-based cron) | PROPOSED |
| Photo storage | S3-compatible object storage, private | PROPOSED |
| Notifications | In-app first, email second | PROPOSED |

## Folder structure (repo root, no `src/`)
```
AGENTS.md
context/                 project knowledge (the 7 core files + feature-spec)
app/                     pages, layouts, route handlers (UI only in pages)
app/api/                 request handlers
components/ui/           shadcn foundation (protected, CLI-managed)
components/              app-level UI built on shadcn
server/services/         business rules and status transitions
server/jobs/             hourly matcher, expiry sweeps
server/db/               Prisma client and query helpers
lib/                     pure helpers (scoring, validation schemas, formatting)
prisma/                  schema.prisma and migrations
generated/prisma/        generated client (never edit, git-ignored)
scripts/                 one-off scripts (db:check)
proxy.ts                 Clerk (middleware.ts on Next.js 15 or older)
```
Imports go one way: pages → route handlers/actions → services → db. Pages never call Prisma directly.

## Auth (Clerk)
- Clerk is the only source of identity. No custom password, session or cookie code.
- `clerkMiddleware()` in `proxy.ts` protects routes. Public routes are an explicit allow-list: landing, FAQ, safety, browse found, sign-in, sign-up.
- Server code reads the user with Clerk's `auth()`. A user id from the client is never trusted.
- The app keeps its own `User` row, linked by unique `clerkUserId`, created on first authenticated request.
- **Figma's Join screens are custom designs** (full name, optional phone, email, password, "OR" social button, six-box code entry). They are built with Clerk's custom-flow APIs so the UI matches Figma. Clerk's prebuilt components are only a temporary fallback. Check Clerk's current docs for the exact API before building (PROPOSED).
- Roles: `USER`, `ADMIN`. A suspended user is blocked in services.
- Only the two parties of a match can act on it: the owner (lost reporter) and the finder (found reporter).

## Data rules
Full schema is written later (spec "Prisma schema"). Archived drafts are in `_archive/reference/`. The schema must follow these rules and the corrections below.

**Core tables:** `User`, `Category`, `Area`, `UserArea`, `Report` (LOST and FOUND share it, `type` tells them apart), `ReportPhoto`, `Match`, `VerificationQuestion`, `VerificationAttempt`, `VerificationAnswer`, `Handover`, `HandoverFeedback`, `MatchMessage`, `Notification`.

**Schema changes required by Figma and decisions (apply when the schema is written):**
1. `User`: add `clerkUserId` (unique); remove `passwordHash`; remove the `AuthCode` table. Optional phone is an open question.
2. `UserArea`: the onboarding screen lets a user pick the areas they move around in.
3. `Report.status` needs a `DRAFT` value (wizards autosave).
4. `Report` stores a **time window** (`occurredFrom`, `occurredTo`), not one timestamp, and a location uncertainty radius in metres (`locationRadiusM`, options 200, 500, 1000, 2000).
5. `Match` score parts: `scoreLocation` 0–30, `scoreText` 0–40, `scoreAttributes` 0–30, total `score` 0–100. (Drafts used location/time/text. Wrong.)
6. Verification answers and expected answers are **encrypted**, not hashed.
7. No help-desk fields anywhere. The finder always reviews answers.
8. The dashboard "stage n / 6" is derived from report and match status, not stored.

**Status lifecycles**
- Report: DRAFT → OPEN → MATCHED → VERIFYING → HANDOVER → CLOSED; also CANCELLED, EXPIRED.
- Match: SUGGESTED → VERIFYING → VERIFIED → CLOSED; also DISMISSED, REJECTED, EXPIRED.
- Verification attempt: PENDING → APPROVED or REJECTED. Max 3 per match (app and database).
- Handover: PENDING → COMPLETED, EXPIRED or CANCELLED. One per match.

## Matching
The matching job compares open LOST and FOUND reports from different users, with the same category and area and a found date within the configured 30-day window (including the preceding day for the two-hour tolerance). Pure scoring uses Location (30), Text similarity (40), and Attributes (30); identifiers such as serial numbers and IMEIs are never selected for scoring. Eligible pairs scoring at least 60 receive a `SUGGESTED` Match. Each lost report has at most three active suggestions, which expire after seven days; duplicate pairs are skipped and lost-report status is recomputed after creation or expiry.

`runMatching` processes bounded batches under a PostgreSQL transaction advisory lock and records count-only `MatchRun` summaries. `/api/jobs/matching` requires `CRON_SECRET`; `npm run match:run` runs the same job locally. Deployment scheduler configuration remains to be confirmed. A new match creates exactly one `NEW_MATCH` notification for the lost reporter; there are no finder notifications or email/SMS sends.

The dashboard's owner-scoped queries use the owner's lost-report title and only the found report's public date and area. They do not select found descriptions, private attributes, identifiers, photos, or finder identity. The unread count is limited to that app user's unread `NEW_MATCH` notifications. Report submissions are limited to five per type in a rolling 24-hour window; drafts are excluded.

## Storage
- PostgreSQL: all state, encrypted answers, hashed codes, and private report photo bytes in `ReportPhotoData`. Photo metadata is stored separately in `ReportPhoto`; ordinary report and photo-list queries never select the byte column.
- Photo bytes are returned only by the authenticated photo route after checking the report owner. Photos are limited to three per draft and 1,500,000 bytes each; type is determined from the JPEG, PNG or WebP signature.

## Security
- **Private fields** (description, brand, colour, marks, exact place, coordinates, photos) go only to the report owner, or to a party of a match that is `VERIFIED` or later.
- **Handover code:** 6 digits, generated server-side and encrypted at rest with the existing AES-256-GCM application key, expires after 24 h, locks after 5 wrong entries. The owner sees the plaintext only while the handover is `PENDING` and the code is usable; the finder never receives it.
- **Answers:** encrypted at application level with a key from environment config. Only the two parties can read them.
- Rate-limit answer submissions, code entry and messages. Clerk covers sign-in limits.
- Never log codes, answers, photo URLs, tokens or keys.

## Environments
`local` (Docker Postgres) → `staging` → `production`, each with its own Clerk instance. Migrations: `prisma migrate deploy`. Seed: categories and the 8 areas.

## Invariants
1. Request handlers do no long-running work; jobs do.
2. State lives in Postgres; files live in object storage.
3. Authentication comes only from Clerk; authorization (owner of report, party of match) is checked in services at every mutation.
4. Status changes happen only in services, which check the current status first and use a transaction for multi-row changes.
5. Public and private data have separate types and queries. A public query can never return a private column.
6. Handover codes and verification answers are encrypted, neither logged or sent to the wrong party.
7. Client components only where browser interactivity needs them.
8. No help-desk, partner or staff concept exists in code.
