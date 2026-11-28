# Progress tracker

The one place that says where the build stands. It must match reality, not the plan. Update it at the end of every unit.

**Last updated:** 2026-11-29
**Current phase:** 1 · Design system and public site
**Current unit:** Spec 01 · Public site implemented; Figma visual review and Lighthouse checks remain

Marks: `[ ]` not started · `[~]` in progress · `[x]` done and verified · `[!]` blocked.

## Where we really are
- [x] Seven core context files and `AGENTS.md` written (this reset). Everything else moved to `context/_archive/` and is not authoritative.
- [x] Unit 0.1 verified: Next.js 16.4.6 App Router exists at `app/`; React 19.3.0, Tailwind 4.3.3, TypeScript 5.9.3, and ESLint 9.39.5 are installed.
- [x] `tsconfig.json` has `strict: true`; `npm run typecheck` passes.
- [x] `npm run dev` starts and the home page returns HTTP 200.
- [x] Unit 0.2 shadcn/ui initialized: `components.json`, `components/ui/`, and `lib/utils.ts` exist; required packages are installed. Production build passes.
- [~] Unit 0.3 Clerk is installed and wired through `proxy.ts` and `<ClerkProvider>`; local key values are present, but runtime auth and `auth()` have not been verified.
- [~] Unit 0.4 Prisma 7.10.1, Postgres adapter, schema, config, generated client, singleton and `db:check` script are present. Schema validation, client generation, typecheck and build pass. No Postgres service is available at the generated localhost URL; Docker was not used at the user's request.
- [x] Unit 0.5 scripts, Prettier, ESLint, `.gitignore` and the architecture folder skeleton are present; `typecheck`, `lint`, `format:check` and `build` pass.
- [~] Spec 01 implementation is in place: tokens/fonts, brand wrappers, public layout, landing page and FAQ. Figma comparison, browser-width screenshots and Lighthouse accessibility scores remain unverified because Figma and a browser automation tool are unavailable in this session.
- [ ] Initial repository files are untracked; there are no commits yet, so unit 0.6 cannot confirm they are committed.
- Figma file: 12 frames. 8 original (01–08) and 4 we added (09 Verify ownership, 10 Handover, 11 Closure, 12 FAQ). Landing hero has a vector background layer. The landing nav already says "FAQs" instead of "Help desks". No `13 · Help desks` frame exists in the file.

## Phases
Phases run in order. Specs are written one phase ahead, not all at once.

| # | Phase | Screens | Exit criteria |
|---|---|---|---|
| 0 | Setup | – | App runs; typecheck, lint, format and build pass; Clerk, Prisma and shadcn wired; DB check passes (spec 00) |
| 1 | Design system and public site | 01 Landing, 12 FAQ, Safety, Browse found (design needed) | Tokens, fonts, wrappers; public pages match Figma at desktop and mobile |
| 2 | Auth and onboarding | 02, 03, 04, sign-in (design needed) | Sign up, email code, sign in, onboarding with areas; `User` row per Clerk user |
| 3 | Schema and app shell | 05 Dashboard shell | Schema from `architecture-context.md` migrated and seeded; protected app layout and nav |
| 4 | Reports | 06, 07 plus missing steps | Lost and found wizards save drafts and submit; public/private split proven by test |
| 5 | Matching | 08, dashboard cards | Hourly job, no duplicates; score breakdown screen; owner notified |
| 6 | Verification | 09, finder review (design needed) | Answers encrypted; 3-attempt limit enforced; private details unlock only when verified |
| 7 | Handover and closure | 10, 11 | Code seals handover; both reports close; feedback; notifications |
| 8 | Hardening and pilot | – | Privacy tests, rate limits, end-to-end test, accessibility, staging, pilot launch |

## Phase 0 checklist (spec 00)
- [x] 0.1 Inspect repo, scaffold Next.js if missing, strict TypeScript
- [x] 0.2 shadcn/ui initialised; production build passes
- [~] 0.3 Clerk installed, `proxy.ts`, `<ClerkProvider>`, env names in `.env.example`; typecheck and build pass. Local keys are present; runtime auth remains unverified.
- [~] 0.4 Prisma 7.10.1, Postgres adapter, config, empty schema, generated client and `db:check` script set up. `prisma generate`, `prisma validate`, typecheck and build pass. `db:check` did not reach Postgres; no service is listening on localhost:5432. Docker was not used at the user's request.
- [x] 0.5 Scripts, Prettier, ESLint, `.gitignore`, folder skeleton
- [ ] 0.6 Confirm `AGENTS.md` and context files are committed

## Phase 1 implementation (spec 01)
- [~] 1.1 Colour tokens, semantic shadcn variables, radius scale, Google fonts and metadata; temporary token page returned HTTP 200 and was removed. Visual inspection remains pending.
- [x] 1.2 shadcn Button, Badge, Accordion, Tabs and Sheet added by CLI; Rudisha `AppButton`, `Chip`, `Pill` and `Logo` wrappers added.
- [~] 1.3 Public navbar, Sheet menu, footer and public layout added; support contact follows the empty-email rule. Keyboard and touch operation remain untested.
- [~] 1.4 Landing sections and specified copy overrides implemented. Hero now uses an illustrated Nairobi background image and a straight-on iPhone-style dashboard mockup with a Dynamic Island. FAQ is included after “Start with a report” and before the shared footer. Typecheck and lint pass. Current full format check flags `components/public/public-footer.tsx`; production build fails prerendering `/faq` because that footer calls `new Date()`. Figma-only copy and visual comparison are unverified.
- [~] 1.5 FAQ route and landing section reuse the accordion/tabs component and eight specified FAQ entries. Landing navigation links to `/#faq`. Filtering and keyboard interaction remain untested.
- [~] 1.6 Responsive and accessibility rules added in code, including reduced-motion support. No 1440/1024/768/390 browser screenshots, keyboard interaction run-through or Lighthouse scores were available.

## Figma clean-up (help desks and outdated copy)
Blocked or partly done because of Figma tool limits. Each item is a text or layer change.
- [ ] 01 Landing: trust row "HELP DESK HANDOVERS"; step 5 text ("Meet at a partner help desk…"); trust item 03 ("The finder or help desk…"); toast "Reviewed 0.4 s after you tap"
- [ ] 02 Join: "Recent returns" rows mention CBD, Kilimani and Westlands Help Desks
- [ ] 05 Dashboard: nav link "Help desks"; activity row about Westlands Help Desk; "Nearest help desk" card
- [ ] 07 Report found: "Dropped at Westlands Help Desk" option; "Who reviews the answers?" group (remove "Help desk staff"); "STORED HASHED" chips and "answers stored as hashes" → "encrypted"
- [ ] 08, 09, 10, 11: nav link "Help desks" → remove
- [ ] 09: "answers are stored as hashes" → "encrypted"
- [ ] 10 Handover: replace the help-desk card, steps, "show it only at the desk" and "photo ID" tip with "meet the finder" and the code
- [ ] 11 Closure: "17:00 · Westlands Help Desk"
- [ ] 12 FAQ: nav link "Help desks" → "FAQs"; "Where do I collect my item?" question and answers
- [ ] Design the gaps listed in `ui-context.md`

## Open questions
1. Confirm Next.js 16 and hosting. *(blocks phase 0)*
2. "Phone (optional)" on sign-up: why do we collect it, and is it a Clerk attribute or an app field? The design says phone numbers are never shared. *(phase 2)*
3. "OR" button on sign-up: which social provider? *(phase 2)*
4. What does the finder choose for "where is the item now?" without help desks? (for example "I still have it" and "I left it with someone")? *(phase 4)*
5. Photos: required or optional, how many, moderation. Storage provider. *(phase 4)*
6. Match threshold and how time is scored inside Location, Text and Attributes. *(phase 5)*
7. Code direction (owner shows, finder enters) and lifetime (24 h assumed), lock after 5 wrong entries (assumed). *(phase 7)*
8. Safety tips and a "report a problem" action, since no staff are present. *(phase 7)*
9. Notifications: email only, or also SMS or WhatsApp. *(phase 5)*
10. Abuse and fraud moderation without staff. *(phase 8)*
11. Test runner (Vitest proposed). *(phase 1)*
12. Languages: English only, or Kiswahili too. *(later)*
13. Map provider for the location picker. *(phase 4)*
14. Verify Clerk runtime auth and `auth()` using the local development keys already present in `.env.local`. *(setup unit 0.3)*
15. Set `DATABASE_URL` in the ignored `.env` file to a reachable PostgreSQL instance and rerun `npm run db:check`; Docker was excluded by request. *(blocks completion of setup unit 0.4)*
16. Connect Figma and compare Landing (01) and FAQ (12) at desktop/mobile widths; the Figma-only landing copy could not be read in this session. *(spec 01 visual verification)*
17. Set `NEXT_PUBLIC_SUPPORT_EMAIL` if the footer and FAQ contact action should be active; it is empty in `.env.example`. *(spec 01)*

## Decisions
- 2026-11-28 · Seven core files plus `AGENTS.md` are the only authoritative context. All else archived.
- 2026-11-28 · Source of truth: product rules for behaviour, Figma for layout. Mismatches are listed here, not guessed.
- 2026-11-28 · Match score parts are Location /30, Text similarity /40, Attributes /30 (read from Figma 08). Earlier drafts were wrong.
- 2026-11 · Clerk for auth; shadcn/ui with Tailwind; PostgreSQL with Prisma 7; TypeScript strict.
- 2026-11 · Join screens are built from Figma with Clerk's custom flow, not Clerk's default look (proposed).
- 2026-11 · Help desks, partner and staff roles are removed. Handover is sealed by the owner's code, entered by the finder.
- 2026-11 · The finder reviews answers; answers are encrypted, not hashed.
- 2026-11 · Clerk file is `proxy.ts` on Next.js 16 (`middleware.ts` on 15 or older).
- 2026-11 · Prisma stays on 7.x. A newer major exists and has not been evaluated.
- 2026-11 · Ghost AI's context was used only as a model for structure (invariants, scoping, protected components).

## Change log
- 2026-11-28 · Reset. Rewrote the seven core files from the real Figma frames, archived the rest, listed all mismatches and open questions.
- 2026-11-28 · Setup unit 0.1 verified: Next.js 16.4.6 App Router, strict TypeScript, typecheck, and a local HTTP 200 response. Next up is unit 0.2.
- 2026-11-28 · Setup unit 0.2 verified: initialized shadcn/ui config, installed its required packages, added the class helper and empty UI folder; `npm run build` passes. Next up is unit 0.3 (Clerk).
- 2026-11-29 · Setup unit 0.3 in progress: installed Clerk, added the Next.js 16 `proxy.ts`, wrapped the app with `ClerkProvider`, and added empty local/example env keys. Typecheck and production build pass; runtime auth awaits Clerk development keys.
- 2026-11-29 · Setup unit 0.4 in progress: installed Prisma 7.10.1, `@prisma/adapter-pg`, `pg`, `dotenv`, `tsx` and `@types/pg`; added the config, empty schema, generated-client path, singleton, and `db:check`. Generation, schema validation, typecheck and build pass. Docker was not used; a live DB check awaits an available Postgres URL. The `tsx` invocation also hit a host `uv_os_get_passwd` error before the query ran.
- 2026-11-29 · Setup unit 0.5 completed: added Prettier and `format:check`, tightened `.gitignore` to ignore `.env*` except `.env.example`, and added the missing architecture skeleton directories.
- 2026-11-29 · Spec 01 implementation: added design tokens and Google fonts, brand wrappers, shadcn primitives, public nav/footer, landing page and FAQ. `typecheck`, `lint`, `format:check` and `build` pass; `/`, `/faq` and the temporary token preview returned HTTP 200. Figma comparison, browser screenshots and Lighthouse remain pending.
- 2026-11-29 · Added the reusable FAQ section after the landing page's “Start with a report” CTA and before the shared footer; the FAQs navigation now targets `/#faq`.
- 2026-11-29 · Refined the landing hero with a local illustrated Nairobi SVG background and a straight-on dashboard phone mockup with a Dynamic Island. `context/README.md` was missing; read the available guides and landing spec. Visual browser comparison remains unverified.
- 2026-11-29 · Hero refinement checks: typecheck, lint and `git diff --check` pass. Full format check flags existing style in `components/public/public-footer.tsx`. Production build is blocked while prerendering `/faq` by the footer's `new Date()` call; this is outside the hero change.
