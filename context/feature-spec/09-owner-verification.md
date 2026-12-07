# 09 · Owner verification: answering the finder's questions

**Status:** Approved (build after spec 08 is signed off)
**Phase:** 6 · Verification
**Figma frame:** `09 · Verify ownership` (`35:64`). App nav `35:65`, form `35:84`, side column `35:115`.
**Depends on:** spec 08 done and verified (claim moves a match to `VERIFYING`), spec 05 (finder's questions and encrypted answers, `lib/crypto/answers.ts`), spec 07 (`Match`, `Notification`)

## Goal
After claiming a match, the owner answers the finder's two or three private questions at `/matches/[id]/verify`. They get at most **3 attempts** per match. Answers are stored encrypted, the finder is notified in the app, and the owner then waits for the finder's decision. This spec also builds the **service rules for the finder's decision** (approve or reject an attempt) so the owner flow and its state changes can be tested end to end. The finder's review **screen** is spec 10.

## Read first
`AGENTS.md` and the files it lists, in order, then `feature-specs/05-report-found.md` (questions, encryption) and `feature-specs/08-match-screen.md` (claim). Open Figma frame `35:64` with `get_design_context` and a screenshot before building 9.5. Figma's output has outdated copy (see "Copy changes").

## Before you start
1. Report what exists: `VerificationQuestion`, `lib/crypto/answers.ts` and its tests, `Match` and `Notification` models, `VERIFY_ENABLED` in `lib/nav.ts`, the dashboard `caseStatus` function.
2. Confirm spec 08 is signed off in the tracker. If not, stop and report.
3. `ANSWER_ENCRYPTION_KEY` must be set in `.env.local` (same key as spec 05). Database commands may need to run outside Codex's sandbox; say clearly when one was blocked and never mark a check done that did not run.

## Product rules for this spec
1. **Only the owner** (reporter of the lost report on the match) can open the verify screen or submit answers. Everyone else, signed in or not, gets a plain 404. The finder's view is spec 10.
2. **The owner sees the finder's question prompts only.** The finder's expected answers, the other attempts' answers and any private found-item data never reach the browser. The owner also cannot read back their own submitted answers.
3. **Every question the finder set is required.** Each answer is 1 to 200 characters after trimming.
4. **At most 3 attempts per match**, enforced in the service and in the database. Only **one attempt can be pending** at a time.
5. **Answers are encrypted** with the existing AES-256-GCM helper before they are saved. They are never logged and never held in plain text anywhere on the server after encryption.
6. **Question prompts are untrusted text written by another user.** Render them as plain text only (no HTML, no automatic links).
7. The finder is told in the app only ("An owner answered your questions"). No contact details are exchanged.
8. No help-desk, partner or staff wording or UI.

## Screen states
| Situation | What the owner sees |
|---|---|
| Match `VERIFYING`, no attempt yet or last attempt rejected, attempts left | The form (Figma), with "N ATTEMPTS LEFT" |
| Last attempt `PENDING` | No form. Card: "Answers sent." and "The finder will review them. We will tell you here when they do." with attempt number and sent time, and a ghost "Back to match" |
| Last attempt `APPROVED` (match `VERIFIED`) | Card: "Approved. You proved it's yours." and "Next: arrange the handover." with a primary "Go to handover  →" that is disabled ("Coming soon") until spec 11 sets `HANDOVER_ENABLED` |
| Third attempt rejected (match `REJECTED`) | Calm card: "This one didn't work out." and "You've used all three attempts. Your report stays open and we will keep watching for other matches." with "Back to dashboard" |
| Match is `SUGGESTED` | Redirect to `/matches/[id]` |
| Match `DISMISSED`, `EXPIRED`, `CLOSED` or not the owner's | 404 |

After a rejected attempt with attempts left, the form shows a rose note: "That wasn't a match. You have N attempts left." (the finder's optional note is shown after it if present).

## Copy changes from Figma
- The "Help desks" nav link is not built.
- Banner: Figma says "3 ATTEMPTS LEFT · ANSWERS ARE CHECKED PRIVATELY". Use "{N} ATTEMPTS LEFT · ONLY THE FINDER SEES YOUR ANSWERS".
- Green card heading: use "Only the finder sees your answers." (Figma: "Your answers never leave the check.").
- Ticks: "Answers are stored encrypted"; "Three attempts, then the case moves on"; "Contact details are never shared. Chat stays inside Rudisha." (Figma's first tick says "stored as hashes" and its third says "No phone numbers shared before handover".)
- Add one muted line under the questions (proposed): "Never type a password, PIN or ID number. A real finder will never ask for one."
- The side card keeps the public view: chips FOUND and the category, the general title, "{AREA} · {DAY MON}", and locked rows ("Model and colour", "Lock screen" for Phones or "Contents or markings" otherwise, "Marks and damage").

## Work units
Do them in order. After each unit run its check, **stop and report**, and wait before starting the next.

### 9.1 Plan and inspect (read-only)
Report the findings from "Before you start", read the Figma frame, and list the files you will create or change. Change nothing.

**Check:** the list matches this spec; nothing was changed.

### 9.2 Database
Create the migration with `prisma migrate dev --create-only`, put raw SQL where needed, **show it to the human before applying**.
1. `VerificationStatus` enum: `PENDING`, `APPROVED`, `REJECTED`.
2. `VerificationAttempt`: `id` (uuid), `matchId` (→ `Match`, cascade delete), `attemptNo` (int), `status` (default `PENDING`), `reviewNote` (nullable text), `submittedAt`, `reviewedAt` (nullable). Unique on `(matchId, attemptNo)`. CHECK `attemptNo BETWEEN 1 AND 3`. **Partial unique index** on `("matchId")` where `"status" = 'PENDING'` (one pending attempt per match).
3. `VerificationAnswer`: `id`, `attemptId` (→ `VerificationAttempt`, cascade delete), `questionId` (→ `VerificationQuestion`, cascade delete), `answerEnc` (text). Unique on `(attemptId, questionId)`.
4. Mark every column `// private` in the schema comments.
5. After applying: `prisma migrate status` is clean, a diff of the live database against `prisma/schema.prisma` is empty (check Prisma 7's current `migrate diff` syntax), and the CHECK and the partial unique index exist in the database. Fix problems with a new corrective migration, never by editing history or the database by hand.

**Check:** migration applies on a fresh and the existing database; status clean; diff empty; constraints confirmed; `typecheck`, `lint`, `build` pass.

### 9.3 Pure logic and tests
In `lib/verification/`, table-driven Vitest tests:
1. `attemptsLeft(used)` (3 − used, never below 0) and the banner text.
2. `answersSchema(questionIds)` (Zod): exactly one answer per question id, no extras or duplicates, each trimmed and 1 to 200 characters.
3. `verificationScreenState(match, attempts)`: returns `form`, `waiting`, `approved`, `exhausted`, `redirectToMatch` or `notFound` per the state table.
4. `reviewOutcome({ attemptNo, decision })`: approve gives attempt `APPROVED`, match `VERIFIED`, both reports `HANDOVER`; reject with attempts left gives attempt `REJECTED`, match stays `VERIFYING`, reports unchanged; reject on attempt 3 gives attempt `REJECTED`, match `REJECTED`, found report back to `OPEN`, lost report status recomputed (`OPEN` or `MATCHED`).
5. `reviewNoteSchema`: optional, trimmed, at most 200 characters.

**Check:** `npm run test` passes with edge cases (attempt 3, zero attempts left, whitespace-only answers, 201 characters, duplicate question ids, missing question); `typecheck`, `lint`, `build` pass.

### 9.4 Services
`server/services/verification.ts`, the only code that reads or writes attempts and answers.
1. `getVerificationForOwner(userId, matchId)`: returns only: match id, reference, status, the found item's **public** fields (category name and slug, area name, date, general title), the questions as `{ id, position, prompt }`, the number of attempts used, the latest attempt's status, number and sent time, the finder's rejection note if the latest attempt was rejected, and the computed screen state. Use an explicit minimal `select`. It never selects `expectedAnswerEnc`, any answer, photos, descriptions, identifiers or finder identity. Anyone but the owner gets not-found.
2. `submitAnswers(userId, matchId, answers)`: owner only; match `VERIFYING`; no pending attempt; fewer than 3 attempts; answers validated by `answersSchema` against the report's real question ids. In one transaction: create the attempt (`attemptNo` = used + 1), encrypt every answer with the spec 05 helper and store it, and create an `ANSWERS_SUBMITTED` notification for the finder. If the partial unique index rejects a concurrent second submission, return a calm `InvalidState`: "Your answers are already with the finder."
3. `reviewAttempt(finderUserId, attemptId, decision, note?)`: the **real** decision logic spec 10's screen will call. Finder only (reporter of the found report on the match); attempt must be `PENDING`. Applies `reviewOutcome` in one transaction, sets `reviewedAt` and the optional note, and creates an `ANSWERS_APPROVED` or `ANSWERS_REJECTED` notification for the owner. It does not create a handover (spec 11 extends this function inside the same transaction). The note must never be able to contain the expected answer: the service only enforces length, and spec 10's screen carries the warning.
4. Typed errors as in earlier specs.
5. Tests (mock the database client and the crypto helper): non-owner and finder get not-found on the owner read; the read selects no expected answers and no answers; submit success path (attempt, encrypted answers, notification, one transaction); the fourth attempt is refused; a second submit while pending is refused; wrong or missing question ids refused; the match not `VERIFYING` is refused; plaintext answers never reach the repository or logs; `reviewAttempt` covers approve, reject with attempts left, reject on the third attempt (statuses of match and both reports, notifications), a non-finder is refused, a non-pending attempt is refused.

**Check:** `npm run test`, `typecheck`, `lint`, `build` pass.

### 9.5 Verify screen (Figma `35:64`)
Route `/matches/[id]/verify` inside the app shell (nav shows "Matches" active). Build to match Figma at 1440px with the copy changes above.
1. Pill "STEP 04 · OWNERSHIP"; heading "Prove it's / yours." (76px, second line rust; Figma uses "Braah One", so report which font you see); lead "Answer the finder's private questions. Only the real owner will know them." (19px, muted, 600px wide).
2. A question card per finder question: mono "QUESTION n" and a `REQUIRED` chip, the prompt (DM Sans semibold 24px), and a text input (cream fill, 18px radius, 17px text, placeholder "Type your answer", 200 character limit, a visible label for screen readers). Question prompts render as plain text.
3. The peach banner with the attempts text, the "never type a password" line, and the actions row: ghost "Back" (to `/matches/[id]`) and dark "Submit answers  →".
4. Side column (456px): the public found-report card and the green card with the copy changes above. Below 1100px the side column goes under the form (proposed, no Figma).
5. All five screen states from the table. Re-use existing `Chip`, `Pill`, `AppButton`, `Field` and the found preview pieces from specs 05 and 08.
6. Answers live only in component state. They are never written to local storage, session storage, cookies or the URL, and are lost on reload (say so in the report).

**Check:** side by side with Figma at 1440px; a different user and the finder get 404; page source and network responses contain no expected answers or other private data; `typecheck`, `lint`, `test`, `build` pass.

### 9.6 Submitting answers
1. "Submit answers  →" validates all fields inline (required, 200 characters), then opens a shadcn `alert-dialog` (proposed): title "Send your answers?", text "You have {N} attempts left. Check your answers first.", buttons "Send answers" and "Keep editing".
2. Confirming calls `submitAnswers`; the button is disabled while pending; double-clicks do nothing extra. On success the page shows the waiting state and a toast "Answers sent. The finder will review them." On errors show the calm messages in a rose notice above the actions and keep what the owner typed (except after a successful send).
3. Keyboard and screen reader: the dialog traps and restores focus; errors are announced and linked to their fields.

**Check:** a full submit works against the demo data; a second submit is refused; typed answers survive an error; `typecheck`, `lint`, `test`, `build` pass.

### 9.7 Wiring and dev tool
1. Set `VERIFY_ENABLED` to true in `lib/nav.ts`; the claimed card on the match screen (spec 08) now links to `/matches/[id]/verify`. Add `HANDOVER_ENABLED` (false) for the approved state's button.
2. Dashboard (update spec 06 logic and tests): an owner whose latest attempt is pending sees stage 4 with chip `WAITING` (sand) and a ghost "View status" button; with attempts left and no pending attempt the chip is `VERIFYING` and the dark button "Continue  →" links to the verify screen. The finder's activity feed gains "An owner answered your questions for {found title}. Review them now." from the `ANSWERS_SUBMITTED` notification. The finder's found-report card stays stage 4 `VERIFYING` (its button points to spec 10's route and may 404 until then).
3. Owner activity rows for `ANSWERS_APPROVED` ("Approved! {item title} is ready for handover.") and `ANSWERS_REJECTED` ("Your answers for {item title} weren't a match.").
4. Dev tool `npm run verify:review -- <match reference> approve|reject [note]` (development only; refuses when `NODE_ENV` is `production`): calls the real `reviewAttempt` on behalf of the match's finder for the pending attempt. Extend the spec 08 `match:reset` tool so it also deletes verification attempts and answers for the match.

**Check:** with the demo data, the dashboard and match screen show the right states after submit, approve and reject; `typecheck`, `lint`, `test`, `build` pass.

### 9.8 Final pass
1. Test at 1440, 1100, 768 and 390px: no horizontal scroll, readable stacked layout.
2. Keyboard and screen reader: tab order, labels, the dialog, error announcements, focus visible.
3. Privacy review: inspect the page source and network responses in every state; confirm no expected answer, no submitted answer text, no decrypted data, and no finder identity ever appears; confirm nothing sensitive is logged.
4. Run `typecheck`, `lint`, `format:check`, `test`, `build`; update `context/progress-tracker.md` honestly, including everything not verified.

**Manual test matrix (uses the spec 07 and 08 demo data):** claim a match, open the verify screen from the claimed card; submit with an empty answer and a 201-character answer; confirm dialog cancel and send; waiting state after send; reload during waiting; approve with the dev tool and see the approved state and dashboard; reject once and retry; reject three times and see the exhausted state, the lost report back to open and the found report back to open; try the fourth attempt URL manually; open the verify URL as the finder, as another user and signed out (404); open it for a `SUGGESTED` match (redirect); a prompt containing `<b>` and a URL renders as plain text; two browser tabs submitting at once; phone width; keyboard only.

## Acceptance criteria
- [ ] The verify screen matches Figma `35:64` at 1440px apart from the listed copy changes.
- [ ] Only the owner can see or use it; everyone else gets 404; no expected answer, submitted answer or other private data ever reaches the browser (inspected).
- [ ] Answers are encrypted before storage with the spec 05 helper; no plaintext answer is stored or logged.
- [ ] At most 3 attempts and one pending attempt per match, in the service and in the database; the constraints and index exist and the diff is empty.
- [ ] Submit is race-safe and double-click safe; typed answers survive errors.
- [ ] `reviewAttempt` applies the specified transitions in one transaction, including the third-rejection outcome, and notifies the right user.
- [ ] All five screen states render; the handover button is disabled until its flag is set.
- [ ] The finder is notified in the app only; no contact details are exchanged.
- [ ] Dashboard states and activity rows work for owner and finder; their tests are updated.
- [ ] No hardcoded hex or raw palette classes; no edits in `components/ui/*`; no help-desk wording.
- [ ] Layout holds at 390px; keyboard and screen reader checks pass.
- [ ] `typecheck`, `lint` (zero warnings), `format:check`, `test`, `build` pass; migration status clean; tracker updated honestly.

## Out of scope
The finder's review screen (spec 10), creating the handover and its one-time code (spec 11), the closure screen, email or SMS, editing or reading back submitted answers, cooldowns between attempts, appeals, reporting an abusive question, an answers history page, help desks.

## Assumptions (confirm or change)
- Every question the finder wrote is required for the owner, including a third one (Figma marks the first two REQUIRED).
- Answers are not saved as a draft anywhere; reloading clears them.
- The owner cannot read back their submitted answers.
- The submit confirmation dialog, the waiting, approved and exhausted cards, the "never type a password" line and the side-column stacking are proposals (not in Figma).
- After the third rejection both reports go back to waiting for other matches.
- `reviewAttempt` is built now so the owner flow can be tested; spec 10 adds only the finder's screen and actions, and spec 11 extends the approve path to create the handover.
- Approving sets both reports to `HANDOVER` before a handover record exists; spec 11 will create it in the same transaction and backfill any matches approved in development.

## Report format when done (after each unit, and at the end)
1. What you changed (files, packages, migrations).
2. What you assumed or could not verify, and every proposed (non-Figma) element.
3. Output of `typecheck`, `lint`, `format:check`, `test`, `build`, plus `migrate status` and the diff for 9.2.
4. How it compares with Figma and any differences (include the display font you observed).
5. Anything to add to Decisions or Open questions in `progress-tracker.md`.