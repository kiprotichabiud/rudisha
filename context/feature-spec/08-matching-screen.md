# 08 · Match screen, claim and "Not mine"

**Status:** Approved (build after spec 07 is signed off)
**Phase:** 5 · Matching
**Figma frame:** `08 · Potential match` (`6:163`). App nav `6:164`, header `6:185`, compare row `6:195`, score `6:214`, breakdown `6:262`, actions card `6:284`.
**Depends on:** spec 07 done and verified (`Match`, `Notification`, hourly job, dashboard hookup). Spec 06 (app shell).

## Goal
The owner of a lost report can open a suggested match at `/matches/[id]`, compare their report with the found item (public details only), see the score and its three parts, and either **claim** it ("This is mine") or **dismiss** it ("Not mine"). A simple `/matches` list page lets them find all their matches. After a claim the match moves to verification and the finder is told. The verification screens themselves are the next specs.

## Read first
`AGENTS.md` and the files it lists, in order, then `feature-specs/07-matching-engine.md`. Open Figma frame `6:163` with `get_design_context` and a screenshot before building. Figma's output contains a "Help desks" nav link and the found item's description text; follow this spec instead.

## Before you start
1. Report what exists: the `Match` and `Notification` models and their fields, `lib/matching` (including `band()`), the dashboard service and alert, `lib/nav.ts`, and whether `/matches` routes exist.
2. Confirm spec 07 is signed off in the tracker. If not, stop and report.
3. All database commands may need to run outside Codex's sandbox on this machine (the sandbox could not reach PostgreSQL before). State clearly when a command was blocked; never mark a check done that did not run.

## Product rules for this spec
1. **Only the owner** (the reporter of the lost report) can open a match. Everyone else, signed in or not, including the finder, gets a plain 404. Finder views come in later specs.
2. **The owner sees only public facts about the found item:** category, area, found **date**, the found item's general **title**, and verdict chips. The found item's **description, brand, colour, marks, serial or IMEI, photos, specific place, time window, where it is now, the finder's identity and any contact details are never sent to the browser.** Figma's "Black phone, case cracked" text is not shown; the description row shows "Hidden until verified" with the verdict chip.
3. **Verdict chips:** `MATCH` (mint on green), `CLOSE` (peach on rust), `DIFFERENT` (rose on destructive). Rows that are always hidden show `LOCKED` (sand on ink).
4. **Claiming is irreversible by the owner**, and **dismissing is permanent**: a dismissed pair is never suggested again.
5. **One live claim per found item and per lost report.** While a match is `VERIFYING` or `VERIFIED`, the same found report cannot be claimed through another match, and the same lost report cannot claim a second one.
6. Claiming tells the finder in the app only ("An owner has claimed your item."). No contact details are exchanged.
7. No help-desk, partner or staff wording or UI.

## Screen states
| Match status | What the owner sees |
|---|---|
| `SUGGESTED` (not expired) | The full screen from Figma with the claim and "Not mine" actions |
| `SUGGESTED` past `expiresAt` | Same screen, no actions, a calm note: "This suggestion has expired. We will keep watching for new matches." |
| `DISMISSED` | Header and compare cards, no actions, a note: "You said this isn't yours. We won't suggest it again." |
| `VERIFYING` | Header and compare cards, and instead of the actions card an ink card: "You've claimed this item." with "The finder has been told. Next, answer their private questions to prove it's yours." and a primary button "Answer the questions  →" |
| `VERIFIED`, `REJECTED`, `CLOSED`, `EXPIRED` | Header and compare cards, neutral note "This match is in progress. More details will appear here soon." (later specs fill these in), no actions |

The "Answer the questions" button links to `/matches/[id]/verify` only when a config flag `VERIFY_ENABLED` in `lib/nav.ts` is true. It is false in this spec: the button shows as disabled with a "Coming soon" tooltip until spec 09 sets the flag.

## Work units
Do them in order. After each unit run its check, **stop and report**, and wait before starting the next.

### 8.1 Plan and inspect (read-only)
Report the findings from "Before you start" and list the files you will create or change. Read the Figma frame. Change nothing.

**Check:** the list matches this spec; nothing was changed.

### 8.2 Database
1. Add to `Match` (additive migration): `claimedAt` (nullable timestamp) and `dismissedAt` (nullable timestamp).
2. Add two **partial unique indexes** with raw SQL. Create the migration with `prisma migrate dev --create-only`, put the SQL in it, **review it with the human before applying**:
   - one live match per found report: unique on `"foundReportId"` where `"status" IN ('VERIFYING','VERIFIED')`
   - one live match per lost report: unique on `"lostReportId"` where `"status" IN ('VERIFYING','VERIFIED')`
3. After applying, confirm with `prisma migrate status` and with a diff of the live database against `prisma/schema.prisma` (check Prisma 7's current `migrate diff` syntax), and confirm both indexes exist in the database directly. Do not edit the migration history or the database by hand if something is off; make a new corrective migration.

**Check:** migration applies on a fresh database and on the existing one; status is clean; the diff is empty; both indexes exist; `typecheck`, `lint`, `build` pass.

### 8.3 Pure logic and tests
In `lib/matches/`, with table-driven Vitest tests:
1. `expiryLabel(now, expiresAt)`: "Expires in N days" for 2 or more days, "Expires tomorrow", "Expires today", and `expired` when past (Nairobi time).
2. `suggestedLabel(suggestedAt)`: "Suggested Tue 17 Nov · 15:10" in `Africa/Nairobi`.
3. `ownWhenLabel(date, windowStart, windowEnd)`: "Sat 14 Nov · 13:00–15:00" (the owner's own window); `foundWhenLabel(date)`: "Sat 14 Nov" only (the found window is private).
4. `askNoun(categorySlug)`: heading "Is this your {noun}?" with a fixed map (Phone → phone, Wallet → wallet, Keys → keys, Bag → bag, Clothing → item, and so on); unknown or compound categories use "Is this yours?".
5. `partBar(score, max)`: fill percentage for the three bars, clamped to 0–100.
6. `verdictChip(verdict)`: variant and label for `MATCH`, `CLOSE`, `DIFFERENT`; `LOCKED` for hidden rows.
7. `matchScreenState(match, now)`: maps the status table above to a screen state (`actionable`, `expired`, `dismissed`, `claimed`, `inProgress`).
8. `bandLabel(score)` reuses `band()` from `lib/matching`.

**Check:** `npm run test` passes with tests for every rule and edge case (1 day, same-day expiry, midnight in Nairobi, unknown category, score 0 and 100); `typecheck`, `lint`, `build` pass.

### 8.4 Match service
`server/services/matches.ts`, the only code that reads or changes matches for users.
1. `getMatchForOwner(userId, matchId)`: returns the **owner-safe view model** and nothing else: match id, reference, status, score, the three part scores, `suggestedAt`, `expiresAt`, `claimedAt`; the owner's own lost report (title, category name and slug, area name, date, window, description); the found report's public fields only (category name, area name, date, general title); and the verdicts from `breakdown`. Use an explicit minimal `select`. Return not-found for anyone who is not the lost report's reporter.
2. `listMatchesForOwner(userId)`: the same safe fields in a compact shape for the list, newest and strongest first, SUGGESTED before others.
3. `markMatchSeen(userId, matchId)`: idempotent; sets `ownerSeenAt` if empty and marks that match's `NEW_MATCH` notification read.
4. `claimMatch(userId, matchId)`: owner only; match must be `SUGGESTED` and not expired. In **one transaction**: set the match to `VERIFYING` with `claimedAt` (with a conditional update so only one request wins); set the lost report and the found report to `VERIFYING`; create a `VERIFICATION_REQUESTED` notification for the finder. Claiming a match that is already `VERIFYING` by the same owner returns the current state without error (double-click safe). If the unique indexes reject it because the found item is already being claimed, return a calm error: "Someone else is already verifying this item. We will tell you if it becomes available again." If the owner already has another live claim on the same lost report: "You are already verifying another match for this report."
5. `dismissMatch(userId, matchId)`: owner only; match must be `SUGGESTED`. Set `DISMISSED` with `dismissedAt`, mark its notification read, and recompute the lost report's status (back to `OPEN` when no active suggested matches remain) using the helper from spec 07.
6. Typed errors as in earlier specs (`NotFound`, `Forbidden`, `InvalidState`).
7. Tests (mock the database client): non-owner and finder get not-found; the select contains no private found fields, no photos and no user details of the finder; claim success path (statuses, notification, one transaction); claim twice; claim after expiry; claim when the found item is already being claimed; dismiss recomputes the lost report status; seen is idempotent; the list is owner-only.

**Check:** `npm run test`, `typecheck`, `lint`, `build` pass.

### 8.5 Match screen (Figma `6:163`)
Route `/matches/[id]` inside the app shell (the app nav shows "Matches" active). Build to match Figma at 1440px.
1. **Header:** pill "MATCH #{reference}" and the status chip (`SUGGESTED` peach on rust); heading "We think we found it." (72px, `font-display`, "found it." in rust; Figma uses "Braah One", so report which font you see); on the right two mono muted lines, `suggestedLabel` and `expiryLabel`.
2. **Compare row** (24px gap): left card peach, 32px radius, 30px padding, mono rust "YOUR LOST REPORT", an 84px white thumbnail with the category initials in rust, the title (display 30px), then rows CATEGORY, AREA, WHEN (`ownWhenLabel`), DESCRIPTION (mono 11px labels in a 120px column, DM Sans medium 16px values, line borders). Right card white, "FOUND REPORT", mint thumbnail with green initials, the found item's general title, rows CATEGORY, AREA (each with a verdict chip), WHEN (`foundWhenLabel` with a verdict chip), DESCRIPTION ("Hidden until verified" with its verdict chip), LOCK SCREEN, MARKS and PHOTOS (each "Hidden until verified" with `LOCKED`). The LOCK SCREEN row appears only for the Phone category; other categories show a "DETAILS" row instead.
3. **Score column** (170px): ink circle with the orange ring and the percentage in the display font (112px ring), mono "MATCH SCORE", and the band label (display 22px). Add `MatchScoreRing` in its large size if the dashboard only has the small one. Give it an accessible name such as "Match score 92 percent, very likely".
4. **Breakdown:** three white cards (24px radius, 22px padding): LOCATION, TEXT SIMILARITY, ATTRIBUTES, each with the part score in the display font (44px), "/ 30", "/ 40", "/ 30" in mono, and an 8px orange bar on a line-colour track.
5. **Actions card** (ink, 32px radius, 26px padding): heading `askNoun` (display 28px), "Claiming is free. The finder never sees your contact details." (15px, line colour), Primary "This is mine, claim it  →" and a ghost button "Not mine" (white text and border on ink).
6. **States** as in the table above, using the same card shapes.
7. `MarkSeen` client component calls `markMatchSeen` once on mount (never mutate during server render), then refreshes the router so the "N NEW MATCHES" pill updates.
8. **Not built:** Figma's "Help desks" nav link. Mobile and tablet layout (no Figma): below 1100px the compare row stacks (lost card, score, found card), the breakdown stacks, and the action buttons go full width.

**Check:** side by side with Figma at 1440px (differences listed); another user and the finder get 404; no private found data appears in the page source or network responses (inspect them); `typecheck`, `lint`, `test`, `build` pass.

### 8.6 Claim and "Not mine"
1. **Claim:** the primary button calls `claimMatch`; disable it while pending; on success the page re-renders in the `VERIFYING` state and a toast reads "Claimed. We have told the finder." On the calm errors from 8.4, show them in a rose notice above the actions.
2. **Not mine:** opens a shadcn `alert-dialog` (add with the CLI only): title "Not your item?", text "We won't suggest this one again.", buttons "Yes, not mine" and "Cancel". On confirm call `dismissMatch`, then go to `/dashboard?dismissed=1`, which shows the toast "Got it. We won't suggest that one again." once and removes the parameter.
3. Both actions work by keyboard, restore focus sensibly, and cannot be triggered twice.
4. **Dev reset tool:** `npm run match:reset -- <reference>` (development only; refuses when `NODE_ENV` is `production`) puts a claimed or dismissed match back to `SUGGESTED`, restores the report statuses, and removes the finder notification it created. This lets claim flows be retested before verification exists.

**Check:** claim and dismiss work end to end against the demo data from spec 07; double-clicks do nothing extra; the reset tool restores a clean state; `typecheck`, `lint`, `test`, `build` pass.

### 8.7 Matches list and wiring
1. `/matches` list page (proposed; Figma has none): heading "Your matches" with the display style used on the dashboard; a list of cards in the dashboard case-card style: initials thumbnail, the owner's item title, mono "Found {DAY MON} · {AREA}", the reference, a compact score ring with the band label, the status chip, `expiryLabel` for suggested matches, and a button "Review  →" to `/matches/[id]`. Empty state: "No matches yet. We check every hour and will tell you here."
2. In `lib/nav.ts` set Matches `enabled: true`; the "N NEW MATCHES" pill links to `/matches`; the dashboard alert's "Review match" button links to `/matches/[id]`.
3. Dashboard changes: a found report whose match is claimed shows stage 4 with the `VERIFYING` chip and "Review answers  →" (route not built yet; it may 404); the finder's activity feed gains the row "An owner has claimed {found title}." from the `VERIFICATION_REQUESTED` notification; the "N NEW MATCHES" pill still counts only unread `NEW_MATCH` notifications.
4. Update the dashboard tests for these changes.

**Check:** the list, nav link, pill and dashboard behave as described with the demo data; a different user sees none of it; `typecheck`, `lint`, `test`, `build` pass.

### 8.8 Final pass
1. Test at 1440, 1100, 768 and 390px: no horizontal scroll, readable stacked layout.
2. Keyboard and screen reader: the ring and bars have accessible names, the dialog traps and restores focus, buttons have clear names, status changes are announced.
3. Privacy review: confirm in the page source and network responses that none of the found item's private data, the finder's identity or any contact detail is ever sent; nothing sensitive is logged.
4. Run `typecheck`, `lint`, `format:check`, `test`, `build` and update `context/progress-tracker.md`, including every limitation you could not verify.

**Manual test matrix (uses the spec 07 demo seed):** file a lost phone report, run `npm run match:run`; open the match from the dashboard alert; see the pill count drop after opening; compare every row with Figma; claim it and see the claimed state; sign in as a second user and try the same URL (404); dismiss a different match and see the toast; try claiming a found item that is already claimed; let a match expire (set `expiresAt` in the past) and open it; open `/matches`; use `match:reset`; phone-width window; keyboard only.

## Acceptance criteria
- [ ] `/matches/[id]` matches Figma frame `6:163` at 1440px apart from the listed changes (no help-desk link; found description hidden).
- [ ] Only the lost report's owner can open a match; everyone else gets 404.
- [ ] No private data of the found item, no finder identity and no contact detail appears in HTML, props or network responses (inspected).
- [ ] Claiming moves the match and both reports to `VERIFYING` in one transaction, tells the finder in the app, and is safe against double-clicks and races; the partial unique indexes exist.
- [ ] "Not mine" is permanent, confirmed by a dialog, and restores the lost report's status when no active matches remain.
- [ ] All screen states in the table render correctly; the verification button is disabled until its flag is set.
- [ ] Opening the screen marks the match seen and the notification read; the pill count updates.
- [ ] `/matches` list works and the nav link is enabled.
- [ ] No hardcoded hex or raw palette classes; no edits in `components/ui/*`; no help-desk wording.
- [ ] Layout holds at 390px; keyboard and screen reader checks pass.
- [ ] `typecheck`, `lint` (zero warnings), `format:check`, `test`, `build` pass; migration status is clean and the diff is empty; tracker updated honestly.

## Out of scope
The owner's question-answering screen (spec 09), the finder's review screen, handover, closure, email or SMS, finder-side match pages, a notifications centre, undoing a dismissal, rescoring, a real map, help desks.

## Assumptions (confirm or change)
- The found description is **not** shown (verdict only), following the privacy rule rather than Figma. Say if you want it revealed.
- "Claim" immediately starts verification and tells the finder; the verification screens do not exist yet, so claimed matches wait until spec 09. The dev reset tool exists for testing.
- Blocking a second claim on the same found item or lost report uses the calm messages above.
- The `/matches` list page, its empty state, the confirmation dialog copy, the state notes and the claimed card are proposals (not in Figma).
- The found "WHEN" row shows only the date and a verdict because the found time window is private.
- The "Is this your {noun}?" heading uses a small noun map; unknown categories read "Is this yours?".
- Mobile and tablet layouts are my proposal.

## Report format when done (b)
1. What you changed (files, packages, migrations).
2. What you assumed or could not verify, and every proposed (non-Figma) element.
3. Output of `typecheck`, `lint`, `format:check`, `test`, `build`, plus `migrate status` and the diff for 8.2.
4. How it compares with Figma and any differences (include the display font you observed).
5. Anything to add to Decisions or Open questions in `progress-tracker.md`.