# Code standards

## General
- Small, single-purpose modules. Fix root causes, no workarounds.
- Follow the structure and invariants in `architecture-context.md`.
- Name things in product language: `lostReport`, `foundReport`, `match`, `handover`, `owner`, `finder`. No "claim", "ticket" or "desk".
- Dates are UTC in storage (`timestamptz`) and shown in `Africa/Nairobi`. IDs are UUID strings.

## TypeScript
- `strict: true`. Avoid `any`; use `unknown` plus validation for outside input. Use `interface` for object shapes.
- Validate all outside input at the boundary with one schema library (Zod), shared by the form and the server handler.

## Next.js
- Server components by default. Add `"use client"` only for browser interactivity or real-time state.
- Route handlers do one thing: parse input, check auth, call a service, return a response.
- No long-running work in handlers.

## Auth (Clerk)
- Use `auth()` on the server. Never accept a user id, role or match party from the client.
- Map Clerk user → app `User` through one shared helper.
- No custom password, session or cookie code.
- Build the Join screens from Figma with Clerk's custom-flow APIs; prebuilt Clerk components are a fallback only.

## UI (Tailwind + shadcn/ui, matching Figma)
- Add shadcn components with the CLI. Never edit `components/ui/*`.
- Put Rudisha variants in app-level wrappers: `AppButton` (primary, dark, ghost), `Chip`, `Pill`, `Field`, `Stepper`, and so on, named after the Figma components in `ui-context.md`.
- Use only the tokens in `ui-context.md` through their Tailwind names. No hardcoded hex, no raw palette classes (`zinc-*`, `orange-*`).
- Use the radius and spacing scale in `ui-context.md`. Match Figma sizes (nav 110, gutters 80, input 55 high).
- Accessible by default: labels, keyboard, visible focus, names on icon buttons.
- Forms keep the user's input and show specific inline errors.
- Before building a screen, read its Figma frame with `get_design_context`. Do not rebuild from memory.

## Services and API
- Business rules and status transitions live in `server/services`. Handlers and pages call services.
- Typed errors (`NotFound`, `Forbidden`, `InvalidState`, `RateLimited`) mapped to responses in one place.
- Response shapes are consistent. Separate types: `PublicReport`, `OwnerReport`, `VerifiedReport`.

## Database
- Prisma only, through `server/db` or services. No Prisma in components.
- Schema changes only by migration. Never edit an applied migration.
- Transactions for multi-row changes (verify match, update reports, create handover).
- Select only the columns you need.

## Security
- Secrets only from environment variables. Keep `.env.example` current.
- Encrypt handover codes and verification answers with the application AES-256-GCM key; never log either.
- Rate-limit code entry, answer submission and messages.

## Testing
- Unit tests: scoring, code generation and checking, status transitions.
- Integration tests: services against a real test Postgres.
- A test proving public queries never return private fields.
- One end-to-end test of the six-step flow once it exists.
- A bug fix comes with a test that failed first.
- The test runner is not chosen yet (see open questions).

## Git
- Branches `feat/<spec>-<name>` or `fix/<name>`. Imperative one-line commits mentioning the spec.
- No unrelated refactors in a feature branch.
- Prettier and ESLint pass before commit; zero warnings on new code.
