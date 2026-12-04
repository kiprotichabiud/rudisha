# AI workflow rules

Applies to every AI agent in this repo. `AGENTS.md` at the repo root points here.

## Principle
Spec-driven, one small unit at a time. The context files say what to build, how, and where progress stands. Do not infer or invent behaviour.

## Before you code
1. Read the files listed in `AGENTS.md`, in order.
2. Find your spec in `context/feature-spec/`. **No spec, no feature code.** If none exists, draft one and ask for approval first.
3. Open the Figma frame(s) for the screen you are building (ids in `ui-context.md`).
4. If anything is unclear, or two files disagree and `AGENTS.md` does not settle it, stop and ask.

## Scope
- Do one spec at a time; prefer small, verifiable steps.
- Split a step if it mixes: UI and a database migration; matching and verification or handover; the hourly job and screens; unrelated routes; or anything the context files do not define.
- If you cannot verify the change end to end quickly, the scope is too big.

## Missing or conflicting requirements
- Do not invent behaviour, copy, tables, endpoints or colours.
- Missing requirement → add it to "Open questions" in `progress-tracker.md`, state your assumption in the spec's "Assumptions", and ask.
- Figma shows something the rules removed (help desks, "stored as hashes", automatic review) → build the layout, follow the rules, and record the mismatch in `progress-tracker.md`.

## Protected code
Do not edit, unless a task explicitly says so:
- `components/ui/*` (shadcn)
- the generated Prisma client
- Clerk's own components and library internals

Put Rudisha styling and logic in app-level components and services.

## Using Figma
- File key `8ueRjBo91DNH09yODKgpHN`. Create a session before any file-tool call and reuse its id.
- Read a screen with `get_design_context` for its node id; use `get_metadata` to list frames and `get_screenshot` when layout matters.
- Figma is the source of truth for layout. Product rules win on behaviour.
- The Starter plan limits tool calls and AI image credits. If a call is blocked, say so, continue with what you have, and list what is left.

## Keeping docs in sync
Update the right file when reality changes:
- structure, stack, security, data rules → `architecture-context.md`
- tokens, components, screens → `ui-context.md`
- conventions → `code-standards.md`
- product behaviour or scope → `project-overview.md`
- status, decisions, open questions → `progress-tracker.md`

## Before moving to the next unit
1. The unit works end to end within its scope.
2. Acceptance criteria in the spec are met; typecheck, lint and tests pass.
3. No invariant in `architecture-context.md` is broken and no private field can leak.
4. `progress-tracker.md` is updated and honest.

## When you finish, reply with
1. What you changed (files, packages, tables, screens).
2. What you assumed or could not verify.
3. How to run or check it.
4. New decisions or open questions you added.

## Style
Plain language, short. Say "I did not verify X" rather than implying it.
