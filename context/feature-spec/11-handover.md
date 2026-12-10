# 11 · Handover with the one-time code

**Status:** Approved (build after spec 10 is signed off)
**Phase:** 7 · Handover and closure
**Figma frame:** `10 · Handover` (`35:149`), the owner's screen. The frame still carries **outdated help-desk wording** (a "Westlands" help-desk card with opening hours, "Go to Westlands", "Show this code", "SHOW IT ONLY AT THE DESK", "A photo ID and your code. The desk checks both…", a "Help desks" nav link and a map). Keep its layout, tokens and the code card; replace that wording as set out below. The **finder's screen has no Figma frame** and is drafted from the same styles.
**Depends on:** spec 10 done and verified (`reviewAttempt`, `Match.verifiedAt`), spec 09, spec 08, spec 04b (photos in the database), spec 02 (`OneTimeCodeInput`)

## Goal
Once the finder approves the owner's answers, both people get a handover screen at `/matches/[id]/handover`. The **owner** sees a six-digit one-time code and safe-meeting guidance. After they meet and the owner has checked the item, the owner gives the code to the finder, the **finder enters it in the app**, and that seals the handover: the match and both reports close. The owner also gets to see the found item's private details and photos now that they are verified. Messaging between the two (to agree where to meet) is spec 12; the closure summary is spec 13.

## Read first
`AGENTS.md` and the files it lists, in order, then `feature-specs/09-owner-verification.md` and `10-finder-review.md`. Open Figma frame `35:149` with `get_design_context` and a screenshot before building. Frames `35:64` and `6:41` show the style for the finder's screen.

## Before you start
1. Report what exists: `reviewAttempt`, the `Match` and `Report` models (check for `closedAt` fields), `lib/crypto/answers.ts`, the photo read route and its permission check, `OneTimeCodeInput`, `HANDOVER_ENABLED` and the other flags in `lib/nav.ts`, the dashboard `caseStatus`.
2. Confirm spec 10 is signed off in the tracker. If not, stop and report.
3. `ANSWER_ENCRYPTION_KEY` must be set. Database commands may need to run outside Codex's sandbox; say clearly when one was blocked and never mark a check done that did not run.
4. Testing needs **two real accounts** (owner A, finder B), as in spec 10.

## Product rules for this spec
1. **The owner shows the code, the finder enters it.** The finder never sees the code, never receives it in any response or notification, and the app never tells the finder how many digits have matched.
2. **Only the owner and finder of a `VERIFIED` (or later) match** can open `/matches/[id]/handover`. Everyone else, signed in or not, gets a plain 404.
3. **The code** is six digits made with a cryptographically secure random generator (never `Math.random`), valid for **24 hours**, and **locks after 5 wrong entries**. A locked or expired code can only be replaced by the owner ("Get a new code"), at most **3 times** per handover.
4. **The code is stored encrypted, not hashed**, with the same AES-256-GCM helper as verification answers, so the owner can see it again while the handover is `PENDING`. It is checked by decrypting and comparing in constant time. It is never logged and never sent to the finder. The owner's screen is `no-store`.
5. **Entering the code is brute-force safe:** each attempt first increments a counter with one conditional database update (only while `PENDING` and fewer than 5 failures), then compares. Parallel requests can never exceed 5 tries.
6. **Completing the handover closes everything in one transaction:** the handover `COMPLETED` with `completedAt` and the finder as `confirmedBy`, the match `CLOSED` with `closedAt`, both reports `CLOSED` with `closedAt`, and a `HANDOVER_COMPLETED` notification for both people. Any other `SUGGESTED` match that involves either report becomes `EXPIRED`, and the affected lost reports' statuses are recomputed.
7. **Unlocking after verification:** once the match is `VERIFIED` or later, the **owner** may see the found item's photos, description, brand, colour, marks, serial or IMEI, specific place and where it is now. The finder gets nothing new. Nobody else ever does.
8. No contact details are exchanged. No help-desk, partner or staff wording or UI.

## Screens and states
Route `/matches/[id]/handover`, inside the app shell (Dashboard active). The page is role-aware.

| Role and situation | What they see |
|---|---|
| Owner, handover `PENDING`, code usable | The Figma screen: six code digits, a live "EXPIRES IN HH:MM · SHARE IT ONLY WITH THE FINDER", steps, actions |
| Owner, code locked or expired | The same layout without digits: "This code has locked after too many wrong tries." or "This code has expired." with a primary "Get a new code" |
| Finder, handover `PENDING`, code usable | Code entry card (six boxes) with "Confirm handover  →" |
| Finder, code locked or expired | "This code has locked. Ask the owner for a new one." or "This code has expired. Ask the owner for a new one." No entry boxes |
| Either, handover `COMPLETED` | "Handed over." card with a primary "See the summary  →" (disabled, "Coming soon", until spec 13 sets `CLOSURE_ENABLED`) and a ghost "Back to dashboard" |
| Match not `VERIFIED` or later, or not a party | 404 |

## Copy (replaces the help-desk wording)
**Owner screen**
- Pill "STEP 05 · HANDOVER" and a `VERIFIED` chip; heading "Ownership verified. / Time to collect it." (76px; second line rust; Figma uses "Braah One", so report which font you see).
- Code card label "YOUR ONE-TIME HANDOVER CODE", digits as in Figma, then mono rust "EXPIRES IN {HH:MM} · SHARE IT ONLY WITH THE FINDER".
- Steps: 1 "Message the finder and agree a public place to meet." 2 "Meet, and check the item really is yours." 3 "Only then, give the finder this code. They enter it in the app, which closes both reports."
- Actions: primary "Open chat  →" (disabled, "Coming soon", until spec 12 sets `CHAT_ENABLED`) and ghost "Get a new code" (opens a dialog: title "Get a new code?", text "The old code will stop working. You can do this up to 3 times.", buttons "Get a new code" and "Cancel"). Figma's "I've collected it" and "Can't make it" buttons are removed.
- Side column, card 1 (peach, replaces the help-desk card): mono rust "MEET SAFELY", heading "Agree a public place." (display 34px), text "Choose somewhere busy and well lit, like a mall or a petrol station. Daylight is best." (no map).
- Side column, card 2 (white, replaces "Bring"): mono "BEFORE YOU SHARE THE CODE", text "Check the item is yours. Never share the code before you have seen it in your hands."
- Side column, card 3 (white, **new**): mono "WHAT THE FINDER REPORTED", photo thumbnails (from the owner-permitted photo route), the found item's title, and rows for description, brand, colour, marks, serial or IMEI, "Found at" (specific place) and "Where it is now" ("With the finder" or "Left at {place name}"). Only rows with a value are shown.

**Finder screen (proposed, no Figma)**
- Pill "STEP 05 · HANDOVER" and a green chip "APPROVED"; heading "You approved them. / Time to hand it back." (second line rust).
- Card (white, 36px radius, 36px padding): mono "ENTER THE OWNER'S CODE", `OneTimeCodeInput`, helper "Only ask for the code when you are handing the item over.", a dark button "Confirm handover  →". Errors: "That code isn't right. {N} tries left." (N from the counter) and the locked and expired states from the table.
- Steps: 1 "Message the owner and agree a public place to meet." 2 "Hand over the item." 3 "Ask for the code and enter it here."
- Side column: the same peach "MEET SAFELY" and white "BEFORE YOU HAND IT OVER" cards ("Never hand the item over before the owner has shown you the code in person."), plus the green card "YOU CONFIRM IT" with ticks: "The code is only ever seen by the owner", "Five wrong tries lock it", "Contact details are never shared. Chat stays inside Rudisha."

## Work units
Do them in order. After each unit run its check, **stop and report**, and wait before starting the next.

### 11.1 Plan and inspect (read-only)
Report the findings from "Before you start", read the Figma frames, and list the files you will create or change. Change nothing.

**Check:** the list matches this spec; nothing was changed.

### 11.2 Database
Create the migration with `prisma migrate dev --create-only`, **show the SQL to the human before applying**.
1. `Handover`: `id` (uuid), `matchId` (unique, → `Match`, cascade delete), `status` (`HandoverStatus`: `PENDING`, `COMPLETED`, `EXPIRED`, `CANCELLED`; default `PENDING`), `codeEnc` (text), `failedEntries` (int, default 0), `regenerations` (int, default 0), `codeExpiresAt`, `confirmedById` (nullable → `User`), `completedAt` (nullable), `createdAt`, `updatedAt`. CHECK `failedEntries >= 0` and `regenerations BETWEEN 0 AND 3`. Mark `codeEnc` and `failedEntries` `// private`.
2. Add `closedAt` (nullable timestamp) to `Match` and to `Report` if not already present.
3. After applying: `prisma migrate status` is clean and a diff of the live database against `prisma/schema.prisma` is empty (check Prisma 7's current `migrate diff` syntax); confirm the unique and CHECK constraints exist in the database. Fix problems with a new corrective migration, never by editing history or the database by hand.

**Check:** migration applies on a fresh and the existing database; status clean; diff empty; constraints confirmed; `typecheck`, `lint`, `build` pass.

### 11.3 Pure logic and tests
In `lib/handover/`, table-driven Vitest tests:
1. `generateCode(randomInt)`: six digits with leading zeros, using an injected secure random function; a test proves leading zeros (for example 4 becomes `000004`) and the range 000000 to 999999.
2. `normaliseCode(input)`: strips spaces and dashes; returns null unless exactly six digits.
3. `codesMatch(a, b)`: constant-time comparison (use the platform's timing-safe function); equal and unequal cases, different lengths.
4. `expiryCountdown(now, expiresAt)`: "HH:MM" remaining, `expired` when past (Nairobi time irrelevant here, durations only).
5. `handoverScreenState(role, handover, match, now)`: the state table (`ownerCode`, `ownerLocked`, `ownerExpired`, `finderEntry`, `finderLocked`, `finderExpired`, `completed`, `notFound`), including boundaries (4 and 5 failures, exactly at expiry).
6. `triesLeft(failedEntries)` (5 minus failures, minimum 0) and `canRegenerate(regenerations)`.

**Check:** `npm run test` passes with edge cases (000000, 999999, expiry boundary, fifth failure, third regeneration, malformed input); `typecheck`, `lint`, `build` pass.

### 11.4 Services
`server/services/handover.ts`, the only code that touches handovers.
1. `createHandover(tx, matchId, now)`: generates a code, encrypts it, creates the `PENDING` handover with `codeExpiresAt = now + 24 h`. **Call it inside the approve path of `reviewAttempt`**, in the same transaction that sets the match `VERIFIED` and both reports `HANDOVER`. Update that function's tests.
2. `getHandoverForParty(userId, matchId)`: returns a **role-specific** view model with an explicit minimal `select`. The owner view includes the decrypted code only when the state is `ownerCode`, the countdown, regeneration count, and the unlocked found-item details from rule 7 (including photo ids for the permitted photo route). The finder view includes no code, no code length, no owner identity, and nothing about the lost report beyond what spec 10 allowed; it includes tries left. Anyone who is not a party, or whose match is not `VERIFIED` or later, gets not-found. Lazily mark a handover `EXPIRED` when it is read past `codeExpiresAt`.
3. `enterCode(finderId, matchId, code)`: finder only; handover `PENDING`, not expired. In **one transaction**: conditionally increment `failedEntries` (only while `PENDING` and below 5; if no row changes, return locked or expired), then compare. A wrong code returns the tries left. A correct code completes the handover and applies rule 6 (including closing both reports and expiring other suggested matches). Reject malformed input without counting it as a try.
4. `regenerateCode(ownerId, matchId)`: owner only; handover not `COMPLETED`; regenerations below 3. New encrypted code, `failedEntries` back to 0, `codeExpiresAt = now + 24 h`, status `PENDING`, `regenerations` plus 1. At the limit return: "You have used all new-code requests. Email support@rudisha.app."
5. Photo permissions: extend the photo read route's check so that, besides the reporter, the **owner of the lost report on a `VERIFIED` or later match** may read that found report's photos. Everyone else still gets a plain 404.
6. Typed errors as in earlier specs.
7. Tests (mock the database client and the crypto helper): the finder view never contains the code; a non-party and a signed-out visitor get not-found; the owner view hides the code when locked, expired or completed; creating a handover inside approve is atomic (a failure rolls back the approval); six wrong entries never exceed five counted tries even when run in parallel; a malformed code is not counted; correct code completion updates the handover, match, both reports, both notifications and expires other suggested matches; regenerate resets counters and respects the limit; the photo permission matrix (reporter yes, owner of a verified match yes, owner of a suggested match no, finder of someone else's report no); no code is ever logged.

**Check:** `npm run test`, `typecheck`, `lint`, `build` pass.

### 11.5 Backfill and dev tools
Development only: refuse to run when `NODE_ENV` is `production`.
1. `npm run handover:backfill` creates a handover for any `VERIFIED` match that lacks one (matches approved before this spec existed).
2. Extend `npm run match:reset` so it also deletes the match's handover and restores the report statuses.

**Check:** a match approved before this spec gets a handover from the backfill; reset leaves a clean state; both tools refuse production mode.

### 11.6 Owner screen (Figma `35:149`)
Build the owner screen as described under "Copy" and the state table, matching Figma at 1440px. Reuse `OneTimeCodeDisplay` (create it if missing: six boxes 76×92, 20px radius, cream fill, 1px border, display font 53px), `Chip`, `Pill`, `AppButton`, and the found-photo thumbnails.
1. The route is dynamic and **uncached**: send `Cache-Control: no-store` (check the current Next.js way) and verify the header.
2. A small client component updates the countdown every minute and refreshes at expiry.
3. Photo thumbnails use plain `<img>` or `next/image` with `unoptimized` and explicit sizes, loaded from the permitted route, with meaningful alt text.
4. The "Help desks" nav link, the help-desk card, the map and the "Bring" text are not built.

**Check:** side by side with Figma at 1440px (differences listed); the finder, another user and a signed-out visitor see different or no content as specified; the response is `no-store`; page source and network responses for the **finder** contain no code; `typecheck`, `lint`, `test`, `build` pass.

### 11.7 Finder screen (proposed)
Build the finder screen as described, marked "proposed, no Figma" in code comments, from the same components. The entry boxes use the existing `OneTimeCodeInput` (numeric, paste support, accessible labels). Below 1100px the side column goes under the form.

**Check:** renders every finder state from the table; no code or code hint appears anywhere in the finder's HTML, props or network responses; `typecheck`, `lint`, `test`, `build` pass.

### 11.8 Actions and flows
1. **Enter code:** "Confirm handover  →" submits to `enterCode`; disable while pending; show wrong-code errors inline with the tries left and keep focus on the boxes; clear the boxes after a wrong code; double-submits do nothing extra. On success show the `COMPLETED` state and the toast "Handed over. Thank you!".
2. **Get a new code:** the dialog from "Copy", then `regenerateCode`; show the new digits and the toast "New code ready. The old one no longer works."; show the limit message when reached.
3. Calm, specific messages for every service error; no technical text.
4. Keyboard and screen reader: dialogs trap and restore focus; errors are announced and linked to the code input; the code display has an accessible name ("Your one-time code, 5 1 7 3 0 9" read digit by digit) that is only present on the owner's screen.

**Check:** with two real accounts: approve in spec 10's screen, the owner sees the code, the finder enters a wrong then the right code, both reports close; a locked code can be replaced; `typecheck`, `lint`, `test`, `build` pass.

### 11.9 Dashboard wiring
Update spec 06's logic and tests.
1. Stage 5 for the owner: chip `HANDOVER` (ink) and the dark button "Show code  →" to `/matches/[id]/handover`. For the finder: chip `HANDOVER` and "Enter code  →" to the same route. Set `HANDOVER_ENABLED` to true in `lib/nav.ts` so the approved cards in specs 09 and 10 link here.
2. The dashboard alert (ink card): owner view "Your match is verified. Time to arrange the handover.", finder view "You approved the owner. Time to hand the item back.", each with a primary button to the handover screen. Existing alert priority rules from specs 07 to 10 stay.
3. Activity rows for `HANDOVER_COMPLETED`: "Handover complete for {title}." for both people.
4. Closed reports (stage 6, chip `RETURNED`) now exist; verify the dashboard shows them correctly at the bottom of the list.

**Check:** with two real accounts both dashboards show the right cards, alerts and rows through every stage; `typecheck`, `lint`, `test`, `build` pass.

### 11.10 Final pass
1. Test at 1440, 1100, 768 and 390px; no horizontal scroll; stacked layouts readable.
2. **Privacy review with real network inspection:** the code appears only in the owner's response in the `ownerCode` state; the finder's HTML, JSON and notifications never contain it; both screens are `no-store`; the found item's private details reach only the owner of a verified match; non-parties get 404; nothing sensitive is logged.
3. **Brute-force test:** from the finder's session attempt six wrong codes, including two at the same moment; confirm the lock arrives after five counted tries and the correct code is then refused until the owner gets a new one.
4. Run `typecheck`, `lint`, `format:check`, `test`, `build`; update `context/progress-tracker.md` honestly.

**Manual test matrix (two real accounts A owner, B finder, a verified match from spec 10):** A opens the handover screen and sees the code; B opens it and sees only the entry card; B enters a malformed code (not counted), four wrong codes, then the right one; both reports close and other suggested matches expire; repeat with five wrong codes to see the lock, then A gets a new code and B succeeds; let a code expire (set `codeExpiresAt` in the past) and see the expired states; regenerate three times and see the limit message; A opens the found item's photos and B tries the same photo address (404); a third user and a signed-out visitor open the handover URL (404); check `no-store`; phone width; keyboard only; the backfill tool on an older verified match.

## Acceptance criteria
- [ ] The owner screen matches Figma `35:149` at 1440px apart from the listed replacements; no help-desk wording, link, card or map remains.
- [ ] A handover is created atomically with approval; the code is six secure random digits, encrypted at rest, never hashed-only, never logged.
- [ ] The finder can never see or receive the code or any hint of it.
- [ ] Entering codes is brute-force safe: at most 5 counted tries even in parallel; locked and expired states work; the owner can get a new code up to 3 times.
- [ ] A correct code closes the handover, the match and both reports in one transaction, notifies both, and expires other suggested matches.
- [ ] The owner sees the found item's photos and private details only after verification; no one else does; the photo route permissions are tested.
- [ ] Only the two parties of a verified match can open the screen; everyone else gets 404; both screens are `no-store`.
- [ ] Dashboard stage 5 and 6 states, alerts and activity rows work for both roles.
- [ ] Migration status is clean and the diff is empty; backfill and reset tools work and refuse production.
- [ ] No hardcoded hex or raw palette classes; no edits in `components/ui/*`.
- [ ] Layout holds at 390px; keyboard and screen reader checks pass.
- [ ] `typecheck`, `lint` (zero warnings), `format:check`, `test`, `build` pass; tracker updated honestly.

## Out of scope
Messaging between owner and finder (spec 12), the closure summary and feedback (spec 13), email or SMS, a scheduled job to expire codes (expiry is checked when read), cancelling a handover, QR codes, location checks, reporting no-shows or fraud, a map, help desks.

## Assumptions (confirm or change)
- The code is **encrypted, not hashed**, so the owner can view it again; the architecture and code standards are updated to match.
- 24-hour lifetime, 5 tries and 3 regenerations are starting values.
- Without chat (spec 12) the two people cannot yet agree a meeting place, so real use waits for spec 12; testing uses two accounts. The "Open chat" button is disabled until then.
- The owner may see serial or IMEI and the specific place of the found item after verification.
- The finder's screen, the regenerate dialog, the new "What the finder reported" card and all copy are proposals (not in Figma).
- Removing "I've collected it" and "Can't make it" is intentional: the finder's code entry is the only thing that seals a handover.

## Report format when done (after each unit, and at the end)
1. What you changed (files, packages, migrations).
2. What you assumed or could not verify, and every proposed (non-Figma) element.
3. Output of `typecheck`, `lint`, `format:check`, `test`, `build`, plus `migrate status` and the diff for 11.2.
4. How it compares with Figma and any differences (include the display font you observed).
5. Anything to add to Decisions or Open questions in `progress-tracker.md`.