# 00 · Project setup

**Status:** Approved (build now)
**Phase:** 0 · Foundation and audit
**Figma frames:** none
**Depends on:** nothing

## Goal
A clean, runnable base: Next.js + TypeScript, Tailwind, shadcn/ui, Clerk and Prisma 7 installed and configured, with tooling, folder skeleton and `AGENTS.md` in place. No product features yet.

## Read first
`AGENTS.md` (repo root) and the files it lists, in order.

## Preconditions (the human does these, not the agent)
- Node.js LTS and a package manager are installed. Use the package manager already indicated by a lockfile; if none, use npm.
- Docker is available for local Postgres (or a Postgres connection string is provided).
- A Clerk development application exists and its two keys are available.
- TypeScript is already installed in the repo (reported; verify, do not assume).

## Work units
Do them in order. Stop after each one and report. Do not start the next until the current one is verified.

### 0.1 Inspect and scaffold
1. Report what exists: `package.json`, `tsconfig.json`, Next.js version, installed deps, git status. Change nothing yet.
2. If there is no Next.js app, create one with `create-next-app`: TypeScript, ESLint, Tailwind, App Router, **no `src/` directory**, import alias `@/*`. Do not overwrite `context/`, `AGENTS.md`, `.git/` or an existing `tsconfig.json` without showing the diff. If the folder is not empty and scaffolding conflicts, scaffold in a temporary folder and copy files over by hand.
3. Ensure `tsconfig.json` has `"strict": true`.

**Check:** `npm run dev` starts; the default page loads; `npx tsc --noEmit` passes.

### 0.2 shadcn/ui
1. Run `npx shadcn@latest init` and accept defaults compatible with Tailwind and the `@/*` alias. This creates `components.json`, `lib/utils.ts` and `components/ui/`.
2. Do **not** add components in this spec and do not restyle tokens (that is spec 01).

**Check:** `components.json` exists; `components/ui/` exists; app still builds.

### 0.3 Clerk
1. Install `@clerk/nextjs`.
2. Create `proxy.ts` at the repo root (Next.js 16+; on Next.js 15 or older use `middleware.ts`) exporting `clerkMiddleware()` with the matcher from Clerk's current quickstart. Check the Next.js version in `package.json` first.
3. Wrap the app in `<ClerkProvider>` in `app/layout.tsx`.
4. Add `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` to `.env.local` (never commit). Add the same names with empty values to `.env.example`.
5. Do **not** build sign-in or sign-up pages or route protection rules (spec 05).

**Check:** app starts with keys present; `auth()` can be called in a server component without error; `next build` passes. If `cacheComponents` is enabled and the build fails on request data outside `<Suspense>`, report it instead of working around it.

### 0.4 Prisma 7 and Postgres
1. Add `docker-compose.yml` with a Postgres service (port 5432, named volume, database `rudisha`). Add `DATABASE_URL` to `.env.example`.
2. Install `prisma@7` and `tsx` as dev dependencies; `@prisma/client@7`, `@prisma/adapter-pg`, `pg`, `dotenv` as dependencies; `@types/pg` as dev. Pin to 7.x. Do not upgrade to a newer major.
3. Run `npx prisma init` (non-interactive). Use `context/_archive/reference/prisma.config.ts` as a guide for `prisma.config.ts` (datasource URL from `DATABASE_URL`, schema at `prisma/schema.prisma`, migrations at `prisma/migrations`).
4. `prisma/schema.prisma` for now contains only the generator (`provider = "prisma-client"`, `output = "../generated/prisma"`), the datasource (`provider = "postgresql"`, no `url`) and **no models**. The real schema arrives in spec 07. Add the generated output folder to `.gitignore`.
5. Create the Prisma client singleton at `server/db/client.ts` using `PrismaPg` with `DATABASE_URL` (guard against creating several clients in dev).
6. Add `scripts/db-check.ts` that connects with the adapter and runs `SELECT 1`. Add script `db:check`.

**Check:** `docker compose up -d` brings Postgres up; `npm run db:check` prints success; no migration is created in this unit.

### 0.5 Tooling and skeleton
1. Scripts in `package.json`: `dev`, `build`, `start`, `lint`, `typecheck` (`tsc --noEmit`), `format`, `format:check`, `db:check`. No `test` script yet (see Assumptions).
2. Prettier config and ESLint config that work together; `lint` and `format:check` pass.
3. `.gitignore` covers `node_modules`, `.env*` (except `.env.example`), `.next`, build output, generated Prisma client, `*.tsbuildinfo`.
4. Folder skeleton with a `.gitkeep` in each empty folder: `server/services`, `server/jobs`, `server/db` (holds `client.ts`), `lib`, `components` (shadcn's `components/ui` already exists), `scripts`.
5. Confirm `context/` is committed at the repo root.

**Check:** `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` all pass.

### 0.6 Confirm the context files
`AGENTS.md` (repo root) and the seven core context files already exist; do **not** rewrite them. Check that they are committed, that `context/_archive/` is untouched, and that `.gitignore` does not exclude them. Then update `context/progress-tracker.md` Phase 0: tick only what you verified in this spec, set "Current unit" to the next unit, add a change-log line.

## Acceptance criteria
- [ ] `npm run dev` starts and loads a page; Clerk keys are read from the environment.
- [ ] `tsc --noEmit`, lint, format check and `next build` all pass.
- [ ] `strict` is on in `tsconfig.json`.
- [ ] `proxy.ts` (or `middleware.ts` on Next ≤15) exists and `<ClerkProvider>` wraps the app.
- [ ] `components.json` and `components/ui/` exist; no shadcn component edited.
- [ ] `docker compose up -d` runs Postgres and `npm run db:check` succeeds.
- [ ] Prisma schema has the generator and datasource only; client generated outside source control.
- [ ] `.env.example` lists every variable with no real values; no secret is committed (check `git status` and `git diff`).
- [ ] Folder skeleton matches `architecture-context.md`.
- [ ] `AGENTS.md` and `context/` are committed.
- [ ] Progress tracker is updated and honest.

## Out of scope
Design tokens and fonts (spec 01), landing page, sign-in pages and route protection (spec 05), real database schema and migrations (spec 07), user sync (spec 08), a test runner, deployment.

## Assumptions (confirm or change)
- No `src/` directory; folders at the repo root as in `architecture-context.md`.
- Next.js 16, so the Clerk file is `proxy.ts`. If the installed Next.js is older, use `middleware.ts`.
- Prisma stays on 7.x to match the schema in `reference/`. A newer major exists but has not been evaluated.
- Test runner is undecided (proposed: Vitest). It will be chosen in a later spec.
- Package manager: whatever the lockfile says, otherwise npm.

## Report format when done
1. What you changed (files, packages, versions installed).
2. What you assumed or could not verify.
3. Output of the five check commands.
4. Anything to add to Decisions or Open questions in `progress-tracker.md`.