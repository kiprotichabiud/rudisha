-- Active: 1796047071311@@127.0.0.1@5432
# 07 · Matching engine

**Status:** Approved (build now)
**Phase:** 5 · Matching
**Figma frames:** `08 · Potential match` (`6:163`) defines what a match is (score out of 100 made of Location /30, Text similarity /40, Attributes /30, a label such as "Very likely", a match reference such as `#A54-0316`, a suggested date, and "Expires in 6 days"). The match **screen** is the next spec (08). This spec builds the engine, the data, the notifications and the dashboard hookup.
**Depends on:** specs 04, 04b, 05 and 06 done and verified (lost and found reports exist; the dashboard has the hidden alert, pill and activity hooks)

## Goal
Every hour the system compares open lost reports with open found reports, scores likely pairs out of 100, creates a match for each pair that scores 60 or more, and tells the owner in the app. The dashboard's match alert, "N NEW MATCHES" pill, activity feed and "SUGGESTED" case state start showing real data. No match screen, claiming, verification or finder notification yet.

## Read first
`AGENTS.md` and the files it lists, in order, then `feature-spec/06-dashboard.md` (this spec fills its `DashboardAlert` type and the hidden parts). Figma's code output for frame 08 contains help-desk wording ("Help desks" nav link); ignore it.

## Before you start
1. Report what exists: the `Report` model and its fields, the dashboard service and its `DashboardAlert` type, the test setup, and any `Match`, `Notification` or area-adjacency data already present.
2. Confirm specs 04b, 05 and 06 are signed off in the tracker. If not, stop and report.
3. The human sets `CRON_SECRET` (a long random string) in `.env.local` before unit 7.5.

## Rules for this spec (the defaults agreed with the project owner)
1. **A match is suggested at a score of 60 or more.** Bands: 85–100 "Very likely", 70–84 "Likely", 60–69 "Possible".
2. **Category must be the same** (hard filter). **Area must be the same** in v1 (hard filter; a neighbouring-areas map is a later decision and the code must accept one later).
3. **Score parts:** Location 0–30, Text similarity 0–40, Attributes 0–30. Time overlap is counted **inside Attributes**, with brand, colour and marks. Exact formulas are in 7.3.
4. **Only the owner is told.** The finder gets no notification and sees nothing until the owner starts verification (a later spec).
5. **Serial numbers and IMEIs are never used for matching.** They exist only for later verification. (Using them would let someone probe found items by filing lost reports with guessed numbers.)
6. **Scores and per-row verdicts only.** The engine stores the three part scores and coarse verdicts. It never copies private text of one report into anything the other side can read.
7. **Notifications are in-app only.** No email or SMS.
8. A pair is evaluated **once**. An existing pair (suggested, dismissed, expired, anything) is never re-created or re-scored.
9. At most **3 active suggested matches per lost report** (the three highest scores). At most **5 reports of each type per user per rolling 24 hours** (see 7.8).
10. A suggested match **expires 7 days** after it is suggested if the owner has not acted.
11. No help-desk, partner or staff wording or logic.

## Work units
Do them in order. After each unit run its check, **stop and report**, and wait before starting the next.

### 7.1 Plan and inspect (read-only)
Report the findings from "Before you start" and list the files you will create or change. Change nothing.

**Check:** the list matches this spec; nothing was changed.

### 7.2 Database: matches, notifications, runs
One additive migration (review the SQL before applying):
1. `MatchStatus` enum: `SUGGESTED`, `DISMISSED`, `VERIFYING`, `VERIFIED`, `REJECTED`, `CLOSED`, `EXPIRED` (all values now so later specs need no enum migration).
2. `Match`: `id` (uuid), `reference` (unique text), `lostReportId` and `foundReportId` (→ `Report`), `status` (default `SUGGESTED`), `score`, `scoreLocation`, `scoreText`, `scoreAttributes` (ints), `breakdown` (json), `algoVersion` (text), `suggestedAt`, `expiresAt`, `ownerSeenAt` (nullable), `createdAt`, `updatedAt`. Unique on `(lostReportId, foundReportId)`. Indexes on `(lostReportId, status)` and `(foundReportId, status)`. Comment each field `// owner-visible` or `// internal`.
   - `breakdown` holds only coarse data: per-row verdicts for category, area, when, description (`MATCH`, `CLOSE` or `DIFFERENT`) and sub-scores. No copied report text.
3. `NotificationType` enum: `NEW_MATCH`, `VERIFICATION_REQUESTED`, `ANSWERS_SUBMITTED`, `ANSWERS_APPROVED`, `ANSWERS_REJECTED`, `HANDOVER_READY`, `HANDOVER_COMPLETED`, `CASE_CLOSED` (all values now).
4. `Notification`: `id`, `userId` (→ `User`), `type`, `matchId` (nullable → `Match`), `readAt` (nullable), `createdAt`. Index on `(userId, readAt, createdAt)`.
5. `MatchRun`: `id`, `startedAt`, `finishedAt` (nullable), `status` (`RUNNING`, `OK`, `FAILED`, `SKIPPED`), `algoVersion`, `pairsEvaluated`, `matchesCreated`, `matchesExpired`, `errorSummary` (nullable text, no private data).
6. Do not add verification, handover or chat tables.

**Check:** the migration applies on a fresh and an existing database; `typecheck`, `lint`, `build` pass.

### 7.3 Scoring (pure functions) and tests
In `lib/matching/` (no database, no network, no side effects). `ALGO_VERSION = "v1"`. Each function is a pure, exported unit with table-driven Vitest tests.

1. **Normalising text:** lower-case, remove punctuation, collapse spaces, drop a small stop-word list (English and Kiswahili basics), apply a **synonym map** in `synonyms.ts` (for example phone, smartphone, mobile, simu; keys, funguo; wallet, purse, pochi; bag, begi, mkoba; ID, card, kitambulisho; laptop, kompyuta; grey, gray; plus a few more per category). The map is a proposal and easy to extend.
2. **Similarity:** `similarity(a, b)` returns 0 to 1 using the Dice coefficient on character trigrams of the normalised text, so small typos still score. Empty input returns 0.
3. **Location (0–30):** same area is required (else not eligible). Same area = 20. Plus up to 6 from `similarity` of the two `specificPlace` texts when both exist (round(6 × similarity)), else 0. Plus a precision bonus from the larger of the two radii: 4 if at most 500 m, 2 if at most 1000 m, 0 if 2000 m.
4. **Text similarity (0–40):** `round(40 × similarity(lostTitle + " " + lostDescription, foundTitle + " " + foundDescription))`, missing description treated as empty. Found titles are general by rule, so the found description matters.
5. **Attributes (0–30):**
   - Time (0–12), using the two time windows as real intervals in `Africa/Nairobi`: found interval overlaps the lost interval = 12; found after the lost interval ends: gap up to 3 h = 9, up to 24 h = 6, up to 7 days = 3, up to 30 days = 1, more = not eligible; found before the lost interval starts by up to 2 h = 4, more = not eligible.
   - Brand (0–6): both present and equal after normalising, or one contains the other as a whole word = 6; one or both missing = 3; both present and different = 0.
   - Colour (0–6): same rule as brand, with colour synonyms.
   - Marks (0–6): both present = `round(6 × similarity(distinguishingMarks))`; either missing = 3.
6. **Total and band:** `score = location + text + attributes`, an integer 0–100. `band(score)` returns "Very likely", "Likely", "Possible", or `null` below 60.
7. **Verdicts for `breakdown`:** category `MATCH`; area `MATCH`; when: `MATCH` for overlap or a gap up to 3 h, `CLOSE` up to 24 h, else `DIFFERENT`; description: similarity at least 0.6 `MATCH`, at least 0.3 `CLOSE`, else `DIFFERENT`.
8. **Reference generator:** `makeReference(categorySlug, random)` returns three upper-case letters of the category and four digits (for example `PHO-0316`). Uniqueness is handled by the caller (retry on conflict).
9. **Fixtures and tests:**
   - The Figma pair (lost "Black Samsung Galaxy A54", description "Black case, small crack on the corner", Westlands, window 13:00–15:00, brand Samsung, colour black; found "A black smartphone", description "Black phone, case cracked", Westlands, 14:20, brand Samsung, colour black) scores at least 70.
   - A different area, a different category, a found item more than 30 days later, and a found item more than 2 h before the loss are all not eligible.
   - Same everything but different colour and brand scores clearly lower than the Figma pair.
   - Same area and category, overlapping time, but nothing else in common scores below 60.
   - Boundary tests at 59, 60, 69, 70, 84, 85.
   - Parts never exceed 30, 40 and 30; the total never exceeds 100.
   - Typos and synonym cases ("smartphone" and "simu" against "phone").
   - Identifier fields are not read by any scoring function (test by passing objects that throw on access).
10. Add `npm run match:explain` (a script printing the part scores for the fixture pairs, built from fixtures only, no database) so the weights can be tuned by eye.

**Check:** `npm run test` passes; `match:explain` prints readable output; `typecheck`, `lint`, `build` pass.

### 7.4 Matching service
`server/services/matching.ts`, the only code that creates matches.
1. `findCandidates(lostReport)`: found reports that are `OPEN`, type `FOUND`, same category and area, not the same user, date within the 30-day window, and not already paired with this lost report. One query with a minimal `select` (only the fields the scorer reads, plus ids). Never select photos.
2. `matchLostReport(lostReport, now)`: scores candidates with 7.3, keeps those at or above 60, keeps the best 3 minus the number of active suggested matches the lost report already has, and returns them.
3. `createMatch(...)`: in one transaction create the `Match` (reference with retry on conflict, `suggestedAt = now`, `expiresAt = now + 7 days`, `algoVersion`, parts, `breakdown`), create a `NEW_MATCH` notification for the lost report's reporter, and set the lost report to `MATCHED` if it was `OPEN`. The found report stays `OPEN` and its reporter gets nothing. A unique-conflict means the pair already exists: skip silently.
4. `expireMatches(now)`: `SUGGESTED` matches past `expiresAt` become `EXPIRED`; a lost report with no active matches left returns from `MATCHED` to `OPEN`.
5. `recomputeLostStatus(reportId)` used by both paths, only touching reports in `OPEN` or `MATCHED`.
6. Users never match with their own reports. Reports that are `DRAFT`, `CANCELLED`, `EXPIRED` or `CLOSED` are never considered.
7. Tests (mock the database client): same-user exclusion, category and area filters, the 30-day window, the cap of 3, no duplicate on a second run, one notification per new match, status transitions, expiry and status recompute, and that no query selects photos or identifiers.

**Check:** `npm run test`, `typecheck`, `lint`, `build` pass.

### 7.5 Job runner, route and command
1. `server/jobs/run-matching.ts` exports `runMatching({ now, budgetMs })`:
   - take a Postgres **advisory lock** so two runs never overlap (if it cannot, record a `SKIPPED` run and return);
   - create a `MatchRun` (`RUNNING`), process open lost reports in batches until done or the time budget (default 50 seconds) is spent, then run `expireMatches`, then update the run with the counts (`OK`, or `FAILED` with a short error that contains no report text);
   - a failure on one pair or report is counted and skipped; it never aborts the run.
2. Route handler `app/api/jobs/matching/route.ts` accepts the method your scheduler uses (check the scheduler's docs; a cron service on Vercel calls with `GET`) and requires `Authorization: Bearer ${CRON_SECRET}`. Missing or wrong secret returns 401 with no detail. Compare secrets in constant time. This path must not be in the public allow-list of `proxy.ts` for browsers: make it skip Clerk but require the secret.
3. Local command `npm run match:run` runs the same function against the local database and prints the run summary (counts only).
4. Add `CRON_SECRET=` (empty) to `.env.example`. Never log the secret.
5. Scheduling is configured at deployment (hourly). Do not add scheduler config in this spec; report what the chosen host needs.
6. Tests: wrong or missing secret gives 401; the advisory lock makes a second concurrent run `SKIPPED`; a run with nothing to do records `OK` with zero counts; a failing pair does not abort the run.

**Check:** `npm run match:run` runs twice with no duplicate matches; `curl` with the wrong secret returns 401 and with the right one returns a summary; `typecheck`, `lint`, `test`, `build` pass.

### 7.6 Development seed and manual verification
Development only: refuse to run when `NODE_ENV` is `production`.
1. `npm run seed:demo` creates one demo finder `User` (email `demo-finder@example.invalid`, a fake Clerk id) and four published found reports owned by it: (a) Phone, title "A black smartphone", Westlands, brand Samsung, colour black, description "Black phone, case cracked", marks "crack on one corner"; (b) Phone, title "A white phone", Westlands, brand Apple, colour white (a distractor); (c) Clothing, title "A grey scarf", CBD; (d) Keys, title "House keys with a tag", Kilimani. Dates are yesterday, Nairobi time.
2. `npm run seed:demo:clean` removes everything the seed created and nothing else.
3. Manual test: sign in as a real user, file a lost phone report for Westlands (brand Samsung, colour black, a window yesterday afternoon), run `npm run match:run`, and confirm: a match to (a) appears, none to (b), (c) or (d), exactly one notification exists, and a second run adds nothing.

**Check:** the manual test passes; the seed refuses to run in production mode; cleanup leaves no demo rows.

### 7.7 Dashboard hookup
Fill the hooks built in spec 06. No new UI is needed.
1. `getDashboardData` returns `alert` for the newest `SUGGESTED` match where the user owns the lost report: match id, owner view, score, the owner's own lost-report title, area name and the found date (public fields only). `unreadMatches` is the count of the user's unread `NEW_MATCH` notifications. Neither value reads private fields of the found report.
2. The "Your cases" card for a lost report with an active suggested match uses stage 3 and the `SUGGESTED` chip with "Review match  →" linking to `/matches/[id]`.
3. Activity gains a row per new match: "{score}% match for your {item title}. Review it now." (new until the owner opens it, which the match-screen spec handles).
4. The "N NEW MATCHES" pill and the match alert now appear when there is data and stay hidden when there is none. Remove nothing from spec 06's empty states.
5. Update spec 06's tests for the new data; add tests for the mapping and for owner-only access.
6. `/matches/[id]` does not exist yet. The links may 404 until spec 08; say so in the report.

**Check:** with the demo data from 7.6, the dashboard shows the alert, the pill, the SUGGESTED card and the activity row for the owner; a different user sees none of it; `typecheck`, `lint`, `test`, `build` pass.

### 7.8 Abuse guard on report submission
Edit the existing submit services from specs 04 and 05 minimally.
1. A user may submit at most 5 reports of each type in any rolling 24 hours. The sixth attempt returns a clear, calm error ("You've filed a lot of reports today. Try again tomorrow.") and changes nothing. Drafts are not counted.
2. Show that error on the review step in the same way as other submit errors.
3. Tests: the limit, the rolling window, and that the other report type is unaffected.

**Check:** `npm run test`, `typecheck`, `lint`, `build` pass.

### 7.9 Final pass
1. Review privacy: no code path puts private found text, brand, colour, marks, identifiers, photos or the finder's identity into any owner-visible query, notification or log.
2. Check that logs from the job contain counts only.
3. Run the complete matrix below, then `typecheck`, `lint`, `format:check`, `test`, `build`.
4. Update `context/architecture-context.md` (matching section) and `context/progress-tracker.md`.

**Manual test matrix:** the demo flow from 7.6; the job run twice; a user with two matching found items; a lost report with four candidates (only 3 suggested); an expired match (set `expiresAt` in the past in development and run the job); a different user's dashboard; the wrong secret on the route; two runs started at once; a lost report in a different area (no match); the sixth report in a day.

## Acceptance criteria
- [ ] `Match`, `Notification` and `MatchRun` exist with the fields above; all enum values are present.
- [ ] Scoring is pure and tested: Location ≤ 30, Text ≤ 40, Attributes ≤ 30, total ≤ 100; threshold 60; bands correct at every boundary.
- [ ] Category and area are hard filters; no identifier field is ever read by scoring.
- [ ] The job is idempotent, takes an advisory lock, respects a time budget, caps 3 suggestions per lost report, expires old suggestions, and records a `MatchRun`.
- [ ] The route requires `CRON_SECRET`; `npm run match:run` works locally.
- [ ] Only the owner is notified; the finder sees and receives nothing.
- [ ] The dashboard shows the real alert, pill, activity row and SUGGESTED card for the owner only.
- [ ] No private field of the found report reaches any owner-visible output or log.
- [ ] Report submission is limited to 5 per type per rolling 24 hours.
- [ ] The demo seed is development-only and fully removable.
- [ ] No hardcoded hex or raw palette classes; no edits in `components/ui/*`; no help-desk wording.
- [ ] `typecheck`, `lint` (zero warnings), `format:check`, `test`, `build` pass; no secrets committed; tracker updated.

## Out of scope
The match screen and its claim and "Not mine" actions (spec 08), marking notifications as read, a matches list page, verification, handover, closure, finder notifications, email or SMS, a neighbouring-areas map, coordinates or distance, image comparison, machine learning, scheduler configuration for a specific host, per-run rescoring.

## Assumptions (confirm or change)
- All weights, the 20/6/4 location split, the time bands, the 30-day window, the 2-hour tolerance, the cap of 3 and the 7-day expiry are my starting values from the agreed defaults. They are expected to be tuned with `match:explain` and real use.
- Same area only for v1; no neighbouring-area data exists.
- Identifiers (IMEI, serial) are excluded from scoring on purpose.
- The synonym map, including the Kiswahili words, is a proposal.
- Match references look like `PHO-0316`; Figma shows `#A54-0316`, whose pattern is unknown.
- Figma's match screen shows the found report's description before verification; that conflicts with our rule that descriptions are private. This spec stores only verdicts. Spec 08 must decide what the screen reveals (default: follow the rule and show verdicts only).
- Hourly scheduling is done at deployment; the route runs the job synchronously within a time budget, which is acceptable at pilot size.
- Exposing exact part scores (27 / 30) lets a determined user learn a little about hidden attributes; the 5-reports-per-day limit and the 60-point floor reduce this, and it is a known residual risk.

## Report format when done (after each unit, and at the end)
1. What you changed (files, packages, migrations).
2. What you assumed or could not verify.
3. Output of `typecheck`, `lint`, `format:check`, `test`, `build`.
4. For 7.3, the `match:explain` output; for 7.6, the manual test result.
5. Anything to add to Decisions or Open questions in `progress-tracker.md`.
