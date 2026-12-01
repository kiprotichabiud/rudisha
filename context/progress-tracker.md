# Progress tracker

The one place that says where the build stands. It must match reality, not the plan. Update it at the end of every unit.

**Last updated:** 2026-12-01
**Current phase:** 4 · Reports
**Current unit:** Spec 04 · Core wizard path implemented; photo storage and Figma visual verification blocked

Marks: `[ ]` not started · `[~]` in progress · `[x]` done and verified · `[!]` blocked.

## Where we really are
- [x] Seven core context files and `AGENTS.md` written (this reset). Everything else moved to `context/_archive/` and is not authoritative.
- [x] Unit 0.1 verified: Next.js 16.4.6 App Router exists at `app/`; React 19.3.0, Tailwind 4.3.3, TypeScript 5.9.3, and ESLint 9.39.5 are installed.
- [x] `tsconfig.json` has `strict: true`; `npm run typecheck` passes.
- [x] `npm run dev` starts and the home page returns HTTP 200.
- [x] Unit 0.2 shadcn/ui initialized: `components.json`, `components/ui/`, and `lib/utils.ts` exist; required packages are installed. Production build passes.
- [~] Unit 0.3 Clerk is installed and wired through `proxy.ts` and `<ClerkProvider>`; local key values are present, but runtime auth and `auth()` have not been verified.
- [x] Unit 0.4 Prisma 7.10.1, Postgres adapter, schema, config, generated client, singleton and `db:check` script are present. Schema validation, client generation, typecheck and build pass. The configured remote PostgreSQL connection is available and `db:check` passes.
- [x] Spec 03b unit 3b.1: User/Area/UserArea schema, reviewed additive migration SQL, and idempotent area seed are implemented. Migration applied successfully to the configured PostgreSQL database; seed ran twice. Prisma validation, client generation, typecheck, lint, build, `db:check`, targeted Prettier check, and `git diff --check` pass. Full `format:check` still reports the two pre-existing landing components.
- [~] Spec 03b unit 3b.2: added server-only Clerk-to-app-user upsert and transactional onboarding-area replacement, retaining Clerk `publicMetadata` updates. Unknown slugs are dropped; skip clears saved areas; suspended users are blocked. Typecheck, lint, build and targeted Prettier check pass. A live signed-in Clerk flow could not be exercised, so mapping and metadata/database synchronization remain unverified end to end.
- [x] Spec 04 revised unit 4.1: added private `description` and `identifiers`, plus `ReportPhoto` metadata with unique storage key, per-report position, and cascade deletion. Applied additive migration `20261201020000_report_private_details_photos`; ran the combined area/category seed twice. Prisma validation/generation, typecheck, lint, build and `db:check` pass. A separate fresh-database migration run remains unverified.
- [x] Spec 04 revised unit 4.2: extended step/full-report Zod schemas for private description and identifiers; added photo validation (JPEG/PNG/WebP, max 5 MB, max 3); retained owner-only draft services and transactional submit; added tests for photo type, size and count. `test` (13 tests), typecheck, lint and build pass.
- [~] Spec 04 unit 4.3: connected `/reports/new/lost` and the owner-only `/reports/[id]/edit?step=…` route to the shared wizard. The client shell has debounced autosave, failure/retry status, preview, stepper and save-and-exit. Database reload, failure recovery and browser rendering have not been manually verified; local TypeScript/lint commands stalled during this turn.
- [~] Spec 04 unit 4.4: wired four-step navigation and step-specific Zod validation; added field-level text areas and retained partial-draft saving. The location controls are native HTML inputs, so the required shadcn CLI components (Select, Popover, Calendar, Textarea, Radio Group, Sonner) are still outstanding. Check commands did not complete.
- [~] Spec 04 units 4.5, 4.7 and 4.8: implemented the written Where & when controls, illustrative radius map, review summaries, submit action and dashboard success message; item description and private-detail fields are present. This is based on written requirements only, not a Figma comparison. Photo upload, private storage and photo review are not implemented because unit 4.6 requires a human-selected provider and dev credentials. End-to-end submit, toast, responsive and accessibility checks remain pending.
- [x] Unit 0.5 scripts, Prettier, ESLint, `.gitignore` and the architecture folder skeleton are present; `typecheck`, `lint`, `format:check` and `build` pass.
- [~] Spec 01 implementation is in place: tokens/fonts, brand wrappers, public layout, landing page and FAQ. The Tourney hero tagline and footer prerender issue are fixed; typecheck, lint, format check and production build pass. Figma comparison, browser-width screenshots and Lighthouse accessibility scores remain unverified.
- [~] Spec 02 unit 2.1: Clerk route protection, auth route constants, dashboard placeholder and signed-in public navigation are implemented. Typecheck and lint pass. Production build reaches the existing `/faq` `new Date()` prerender failure in `components/public/public-footer.tsx`; auth redirects and Clerk runtime behavior remain unverified because no browser session or Clerk dashboard access is available.
- [~] Spec 02 units 2.3–2.5: custom Clerk sign-up/email verification, sign-in (including email MFA when required), Google callback, password recovery, consent checkbox, and `/terms` and `/privacy` pilot-summary routes are implemented. Typecheck and lint pass. End-to-end email/Google flows, actual Clerk dashboard settings, responsive browser behavior, and approved legal policy copy remain unverified.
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
- [~] 1.4 Landing sections and specified copy overrides implemented. Hero uses an illustrated Nairobi background image and a straight-on dashboard mockup. Tourney now styles the hero tagline. FAQ is included after “Start with a report” and before the shared footer. Typecheck, lint, format check and production build pass. Figma-only copy and visual comparison are unverified.
- [~] 1.5 FAQ route and landing section reuse the accordion/tabs component and eight specified FAQ entries. Landing navigation links to `/#faq`. Filtering and keyboard interaction remain untested.
- [~] 1.6 Responsive and accessibility rules added in code, including reduced-motion support. No 1440/1024/768/390 browser screenshots, keyboard interaction run-through or Lighthouse scores were available.

## Phase 2 implementation (spec 02)
- [~] 2.1 Route protection and auth plumbing implemented; typecheck and lint pass. Production build remains blocked by the pre-existing FAQ footer date during prerender. Clerk runtime redirects, public session navigation and configured dashboard auth settings are not verified.
- [~] 2.2 Shared auth UI: shadcn Input and Label added by CLI; auth split layout, Field, OneTimeCodeInput and StepBars implemented. Typecheck and lint pass. Figma screenshot comparison could not be done because Figma tools are unavailable; production build remains blocked by the existing FAQ footer date.
- [~] 2.3 Sign-up page and required legal-consent acknowledgement implemented with Clerk custom flow; live account creation and Google OAuth are not verified.
- [~] 2.4 Email verification page and resend flow implemented; code delivery, verification and timing are not verified against the live Clerk instance.
- [~] 2.5 Sign-in, Google callback, password-reset email-code flow and `/terms` plus `/privacy` summary pages implemented. User-selected destinations are resolved; final policy text requires approval.
- [~] 2.6 Typecheck and lint pass. `format:check` reports existing formatting in `app/(app)/dashboard/page.tsx`, `app/layout.tsx` and `components/public/public-footer.tsx`. Production build compiles and typechecks but remains blocked by the pre-existing FAQ footer date. Browser/accessibility matrix and live Clerk transaction remain unverified.

## Phase 2 implementation (spec 03)
- [~] 3.1 Onboarding route, redirect constants, shared eight-area list, and Clerk `publicMetadata` save action implemented. Typecheck, lint, and production build pass. Signed-out redirect and live sign-up/metadata persistence were not exercised; the Figma frame was unavailable in this session. Unit 3.1 is recorded complete in code, with end-to-end verification still pending.
- [~] 3.2 `ChoiceCard`, `AreaChip`, and `AreaPicker` implemented using the shared area list. The temporary preview route was removed after use. Typecheck, lint, and production build pass. `format:check` still flags the pre-existing `components/public/landing/closing-cta-section.tsx` and `components/public/landing/faq-section.tsx`; no Figma comparison or browser keyboard/responsive check was available.
- [~] 3.3 The `/onboarding` screen now renders the cards, area picker, save/skip actions, pending and error states, with lost/found actions temporarily leading to the dashboard. Typecheck, lint, and production build pass. Live sign-up, metadata persistence, and Figma/browser comparison remain unverified.
- [~] 3.4 Existing signed-in users without `onboardingComplete` are redirected to `/onboarding` by the protected app layout; the onboarding route is kept in a separate route group to avoid a redirect loop and remains protected by Clerk middleware plus `auth.protect()`. Typecheck, lint, and production build pass. Live sign-in and account matrix remain unverified.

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
5. Choose an S3-compatible photo-storage provider and provide development credentials before Feature 04 unit 4.6; the revised spec explicitly stops there until this is decided. *(phase 4)*
6. Match threshold and how time is scored inside Location, Text and Attributes. *(phase 5)*
7. Code direction (owner shows, finder enters) and lifetime (24 h assumed), lock after 5 wrong entries (assumed). *(phase 7)*
8. Safety tips and a "report a problem" action, since no staff are present. *(phase 7)*
9. Notifications: email only, or also SMS or WhatsApp. *(phase 5)*
10. Abuse and fraud moderation without staff. *(phase 8)*
12. Languages: English only, or Kiswahili too. *(later)*
13. Map provider for the location picker. *(phase 4)*
14. Verify Clerk runtime auth, app-user mapping, and onboarding metadata/`UserArea` sync with a live signed-in account. *(setup unit 0.3 and Spec 03b unit 3b.2)*
15. Verify the full migration chain on a fresh PostgreSQL database; this unit was applied to the configured database that already contained the app-data foundation migration. *(Spec 04 unit 4.1)*
16. Connect Figma and compare Landing (01) and FAQ (12) at desktop/mobile widths; the Figma-only landing copy could not be read in this session. *(spec 01 visual verification)*
17. Set `NEXT_PUBLIC_SUPPORT_EMAIL` if the footer and FAQ contact action should be active; it is empty in `.env.example`. *(spec 01)*
18. Approve final Terms and Privacy Policy text before production. `/terms` and `/privacy` routes now contain explicitly provisional product summaries, not complete legal notices. *(spec 02)*
19. Connect Figma/get_design_context for frames `5:175`, `5:176` and `5:187` to verify wizard spacing, typography and structure; the current tools do not expose Figma, so the current screen follows written measurements only. *(Spec 04 visual acceptance)*

## Decisions
- 2026-12-01 · Spec 04 unit 4.1: `windowStart` and `windowEnd` are nullable integer minutes after midnight, an allowed representation in the spec. Category slugs are normalized from the specified category names. Revised spec fields `description`, `identifiers`, and `ReportPhoto` are additive; description and identifiers are private.
- 2026-12-01 · Spec 04 unit 4.2: use Zod for boundary validation and Vitest 3.2.4 for tests; Vitest 3 fits the existing Node type version. Category and area existence/active checks run in the service against PostgreSQL. Dates are compared by calendar date in Africa/Nairobi.
- 2026-12-01 · User approved the minimum Spec 03b data foundation as required prerequisite work for Feature 04. `User.isSuspended` is a boolean defaulting to false; protected services must block suspended users.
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
- 2026-11-30 · User authorized a Clerk password-reset flow, required sign-up consent, and sign-in using the auth split layout; user selected `/terms` and `/privacy` destinations. Routes currently show provisional summaries based only on product rules; obtain approved policy copy before production (open question 18).
- 2026-11-30 · Spec 03 unit 3.1: new users go to `/onboarding`; onboarding completion and selected area IDs are saved in Clerk `publicMetadata` as specified, with the eight areas kept in `lib/areas.ts`. Lost/found destinations remain dashboard placeholders until report routes exist. Figma inspection and live Clerk flow remain unverified.
- 2026-11-30 · Spec 02 unit 2.1 implemented: explicit public allow-list, protected app route, auth path constants, dashboard placeholder and signed-in public nav. Typecheck and lint pass; build is blocked by the existing `/faq` footer `new Date()` prerender issue. Runtime behavior and Figma comparison remain unverified.
- 2026-11-30 · Spec 02 unit 2.2 implemented: added shadcn Input and Label with the CLI and built shared auth layout, field, one-time-code input and step bars. Typecheck and lint pass; build remains blocked by the existing `/faq` footer `new Date()` prerender issue. Figma screenshot comparison was unavailable; headings use the existing `font-display` token as specified.
- 2026-11-30 · Spec 02 auth screens implemented: email/password sign-up and email verification, Google SSO callback, sign-in with email-code second factor, password reset by email code, consent checkbox and provisional terms/privacy routes. Typecheck and lint pass. Live Clerk transactions, browser visual/accessibility checks and final policy copy remain unverified; build remains blocked by the existing FAQ footer date.
- 2026-11-30 · Spec 01 follow-up: connected the loaded Tourney font to the landing hero tagline; moved footer year evaluation out of render to fix Next.js cache-component prerendering. Formatting, typecheck, lint and production build pass.
- 2026-11-30 · Switched the global display font to Braah One as requested and bundled it locally with `@fontsource/braah-one` after the Google Fonts fetch failed. Body and mono fonts are unchanged; typecheck, lint, format check and production build pass.
- 2026-11-30 · Updated the How It Works section to the supplied two-column layout and compact vertical timeline. Removed partner/help-desk language; finder reviews remain part of ownership verification.

## Change log
- 2026-12-01 · Revised Feature 04 units 4.1–4.2: added `Report.description`, `Report.identifiers`, `ReportPhoto`, and photo upload metadata validation. Applied migration `20261201020000_report_private_details_photos`; seeded reference data twice; `test` (13), typecheck, lint, build and `db:check` pass. Fresh-database migration and storage provider remain open.
  - 2026-12-01 · Revised Feature 04 unit 4.3 work in progress: replaced the standalone lost-item page with the shared wizard shell and connected the owner-only saved-draft URL. Verification is pending because local check processes stalled and Vitest hit a sandbox access error. The required Figma frame is unavailable; no claim of visual match is made.
  - 2026-12-01 · Continued Feature 04 UI: replaced placeholder steps with item, where-and-when, private-details and review forms; added step validation, illustrative radius controls, review edit links, submit navigation and a dashboard success notice. Photo upload remains blocked at unit 4.6 pending storage provider and dev credentials; required shadcn primitives and Figma visual verification remain outstanding. Typecheck/lint did not return before timeout; no browser check was completed.
- 2026-12-01 · Fixed the lost-report entry point: onboarding now routes to `/reports/new/lost` instead of the dashboard, and added the first report screen with category/title fields and draft saving. Typecheck, lint and build pass. The rest of the wizard remains in progress pending Figma context for its shared shell and designed step.
- 2026-12-01 · Spec 04 unit 4.2 completed: added `lib/validation/report-lost.ts`, report service and server actions, and 11 schema/service tests using Zod and Vitest 3.2.4. Test, typecheck, lint, and build pass. Full format check still flags the two pre-existing landing files. Paused before wizard UI because the required Figma design context is unavailable; recorded under open question 19.
- 2026-12-01 · Spec 04 unit 4.1 implemented: added ReportType/ReportStatus, Category and Report with public/private comments and required indexes; reviewed and applied additive migration `20261201010000_report_lost`; extended and ran the idempotent category/area seed twice. Prisma validation/generation, typecheck, lint, build, `db:check`, and targeted formatting pass. A separate fresh-database migration run remains unverified. Stopped at the unit boundary before 4.2.
- 2026-12-01 · Spec 03b unit 3b.1 completed: added UserRole, User, Area and UserArea models, reviewed and applied the generated migration, and ran the idempotent Area seed twice. Prisma validation/generation, typecheck, lint, production build, `db:check`, targeted Prettier check and `git diff --check` pass. Full `format:check` still reports pre-existing formatting in two landing components. Stopped at the required unit boundary before adding the Clerk helper or Feature 04 schema.
- 2026-12-01 · Spec 03b unit 3b.2 implemented: added server-only Clerk user mapping and transactional onboarding `UserArea` synchronization while retaining the existing Clerk metadata write. Unknown areas are dropped; empty selection clears saved areas; suspended users are blocked. Typecheck, lint, build and targeted formatting pass. Live Clerk mapping and metadata/database synchronization remain unverified. Stopped at the required unit boundary before Feature 04 unit 4.1.
- 2026-12-01 · User authorized implementing Feature 04 and its missing prerequisites. Approved Spec 03b and started foundation unit 3b.1; no Feature 04 schema is added until the foundation checkpoint is complete.
- 2026-12-01 · Drafted Spec 03b for the missing User/Area/UserArea foundation, Clerk-to-User helper, and onboarding-area sync after Spec 04 preflight found these prerequisites absent. No feature code or schema changes made; approval and suspended-user representation are pending.
- 2026-12-01 · Spec 04 preflight stopped before implementation: the current Prisma schema is empty, with no migrations, category/area seed, or Clerk-to-`User` helper. Recorded the prerequisite blocker under open question 19; no report feature code was added.
- 2026-11-30 · Completed spec 03 units 3.3–3.4 after the user reported the screen was not visible. Added the onboarding screen, save states and error message, and routed incomplete signed-in accounts through onboarding. Typecheck, lint, and production build pass. Live Clerk/browser checks remain pending; format check still reports the two existing landing files.
- 2026-11-30 · Spec 03 unit 3.2 implemented: added the onboarding choice cards and area selection components. Preview route removed. Typecheck, lint, and build pass; format check reports two pre-existing landing component files, and Figma comparison remains unavailable.
- 2026-11-30 · Spec 03 unit 3.1 implemented: onboarding route and Clerk metadata action added. Typecheck, lint, and production build pass. Figma and live Clerk verification remain pending; proceed to unit 3.2 after review.
- 2026-11-30 · Spec 02 unit 2.2 shared auth components added; build still fails on the pre-existing FAQ footer date, and Figma comparison remains unavailable.
- 2026-11-30 · Updated How It Works to match the supplied screenshot; preserved product rules by omitting help desks and retaining finder review. Responsive browser comparison remains unverified.
- 2026-11-30 · Spec 02 unit 2.1 implementation recorded; auth runtime remains unverified and production build is blocked by the existing FAQ footer date.
- 2026-11-29 · Changed the landing hero tagline to use Tourney Bold at the user's request; other display typography remains Bricolage Grotesque. Not visually verified.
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
