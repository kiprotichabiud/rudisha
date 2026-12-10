# AGENTS.md

Rudisha is a lost-and-found web app for Nairobi. Owners report lost items, finders report found items, the system suggests matches, the owner proves ownership, and the item is handed back in person, sealed by a one-time code.

## Read these, in this order, before any task
1. `context/project-overview.md`: what the product is and its rules
2. `context/architecture-context.md`: stack, structure, security, data rules
3. `context/ui-context.md`: design tokens, components, every Figma screen
4. `context/code-standards.md`: how code is written
5. `context/ai-workflow-rules.md`: how you must work
6. `context/progress-tracker.md`: where the build stands, open questions, decisions
7. The spec for your task in `context/feature-spec/`



## Which source wins
1. **Product behaviour and rules:** `project-overview.md` and `architecture-context.md`.
2. **Visual layout, spacing and screen structure:** the Figma file (key `8ueRjBo91DNH09yODKgpHN`).
3. **Where Figma shows something the rules removed** (help desks, "stored as hashes", automatic answer review): follow the rules, build the layout from Figma, and note the mismatch in `progress-tracker.md`. Known mismatches are listed there.
4. If two files disagree and this table does not settle it, stop and ask.

## Hard rules
- One spec at a time. No spec, no feature code.
- Do not invent behaviour, copy, tables, endpoints or colours. Missing requirement → add it to the open questions in `progress-tracker.md`, then ask.
- Auth is Clerk only. No custom password, session or cookie code.
- UI is Tailwind + shadcn/ui. Never edit `components/ui/*`, the generated Prisma client, or Clerk's own components.
- No help desks, partner or staff roles anywhere in code.
- Private report fields never appear in any public or unverified response.
- Handover codes and verification answers are encrypted with the application AES-256-GCM key. Never log either.
- No new dependency without saying why and getting approval.
- Never commit secrets. `.env.local` is never committed; `.env.example` lists names only.

## Commands (available after spec 00 is done)
`npm run dev` · `npm run typecheck` · `npm run lint` · `npm run format:check` · `npm run test` · `npm run build` · `npm run db:check`

## When you finish a task
1. Update `context/progress-tracker.md`: tick only what works end to end, update "Last updated" and "Current unit", add a change-log line.
2. Record new decisions and open questions there.
3. Reply with: what changed, what you assumed or could not verify, how to check it.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
