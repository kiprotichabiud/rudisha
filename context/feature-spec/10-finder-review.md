# 10 · Finder review: approving or rejecting the owner's answers

**Status:** Approved 2026-12-07 with decisions D1–D5 as recommended. Implementation continued on 2026-12-10 at user direction; Spec 09 browser checks remain outstanding.
**Phase:** 6 · Verification
**Figma frame:** none. The design context lists the finder's review-answers screen under "Design gaps". Build from the rules and the design system, or design the frame first (open decision D1).
**Depends on:** spec 09 done and signed off (`reviewAttempt`, `VerificationAttempt`, `ANSWERS_SUBMITTED` notification), spec 05 (`lib/crypto/answers.ts`), spec 08 (claimed match, `VERIFYING`).

## Goal
The finder reviews the owner's answers to their private questions and either approves them or rejects them. Approval moves the match to the approved state (handover is spec 11). Rejection with attempts left sends the owner back to the form. The finder's review screen is the missing piece that resolves open question 34: the finder's "Review answers" button will link here instead of to the owner's `/matches/[id]/verify` route.

## Read first
`AGENTS.md` and the files it lists, in order. Then `09-owner-verification.md` (product rules, service rules, copy), `05-report-found.md` (question storage and encryption), and `08-match-screen.md` (claim lifecycle).

## Before you start
1. Confirm spec 09 is signed off in the tracker. If not, stop and report.
2. Report what exists: `server/services/verification.ts` (`reviewAttempt`), `lib/verification/index.ts` (`reviewOutcome`, `reviewNoteSchema`), `lib/crypto/answers.ts` (`decryptAnswer`), the finder's "Review answers" link on the dashboard.
3. Database commands may need to run outside the sandbox. Never mark a check done that did not run.

## Product rules for this spec
1. **Only the finder** (reporter of the found report on the match) can open the review screen or decide. Everyone else, signed in or not, gets a plain 404.
2. **The finder sees the owner's answers for the pending attempt only.** Older attempts' answers are not shown (see D3).
3. **The finder's expected answers are decrypted on the server for this one page** so the finder can compare. They never reach the owner, the dashboard, notifications, logs or any other response (see D2).
4. **Decisions go through `reviewAttempt`.** This screen adds no new state logic. It only calls the existing function.
5. **The note is optional, 200 characters at most, and must not contain the expected answer.** The screen warns the finder. The service only enforces length, as in spec 09.
6. **No help desk, partner or staff wording anywhere.** Only the finder decides.

## Screen states (computed from match and latest attempt)
| State | Condition | Content |
|---|---|---|
| Waiting for owner | Match `VERIFYING`, no `PENDING` attempt, fewer than 3 attempts used | Calm text that the owner has not sent answers yet. No actions. Ghost "Back to match" |
| Review | Latest attempt `PENDING` | Question prompts, the owner's answer and the finder's expected answer for each question, optional note field, Approve and Reject buttons |
| Approved | Attempt `APPROVED` | Calm approved copy. The handover button stays hidden while `HANDOVER_ENABLED` is false |
| Rejected, attempts left | Attempt `REJECTED`, fewer than 3 used | Waiting state again, with the attempts left and the finder's note if one was given |
| Exhausted | Third attempt `REJECTED` | Copy from spec 09's exhausted state, adapted for the finder; no actions |

Copy (D4, proposed, approved with this spec). Use these strings exactly; change them only by editing this spec.
- Waiting: heading "The owner hasn't sent answers yet." Text "We will show their answers here when they send them."
- Review: heading "Review the owner's answers." Text "Compare each answer with yours. Approve only if they match." Note placeholder "Optional note for the owner. Don't include your expected answer." Actions "Approve answers" and "Reject answers".
- Reject dialog: "Reject these answers?" with "Reject answers" and "Keep reviewing".
- Approved: heading "You approved these answers." Text "The owner has been told."
- Rejected, attempts left: heading "You rejected these answers." Text "The owner can try again. They have {N} attempts left."
- Exhausted: heading "You rejected three sets of answers." Text "The owner has used all their attempts, so this match can't be verified."

## Work units

### 10.1 Plan and inspect (read-only)
Report the existing finder dashboard link, `reviewAttempt`, the attempt select shapes and the notification types. Confirm which route name is free (`/matches/[id]/review` is proposed, D5). Stop after reporting.

### 10.2 Read service
Add `getReviewForFinder(userId, matchId)` to `server/services/verification.ts`:
- Finder only; anyone else gets `NotFound`.
- Explicit minimal `select`. Returns match id, reference, status, the found item's general title and category, the question prompts, the pending or latest attempt's id, status, number and sent time, the owner's answers for that attempt (decrypted), and the finder's expected answers (decrypted, D2).
- Never returns the owner's identity, photos, description, identifiers or private found details.
- Decryption happens only inside this function. No logging of inputs or outputs.

Tests (mock the database and the crypto helper): non-finder and owner get `NotFound`; only the pending attempt's answers are returned; the select excludes identifiers, photos and finder contact details; decryption is called only for the pending attempt; nothing is logged.

### 10.3 Review screen
Route `app/(match)/matches/[id]/review/page.tsx` (proposed, D5) with `connection()` inside Suspense and `auth.protect()`. A client component shows the state table above. Each question shows the prompt, the owner's answer and the finder's expected answer side by side. Render all text as plain text.

Check: side by side with the agreed design (D1) at 1440px and 390px; a different user and the owner get 404; page source and network responses in the review state contain only what the review state needs.

### 10.4 Decision actions
Server action `reviewAttemptAction({ attemptId, decision, note })`:
- Zod envelope check; `auth()`; suspended-user check (as in spec 09's action).
- Calls `reviewAttempt(finderUserId, attemptId, decision, note)`.
- Maps `NotFound`, `InvalidState` and `ValidationFailed` to calm messages. Logs nothing about answers or notes.

Approve and Reject buttons: disabled while pending, double-submit guarded (as in spec 09's form), confirmation dialog for reject ("Reject these answers?", "Reject answers" / "Keep reviewing"). On success, a toast and a refresh into the next state. The page never shows an expected answer after a decision except where D2 allows it.

### 10.5 Wiring
- Point the finder's found-report "Review answers" button at the new route (closes open question 34). Keep the owner's verify route unchanged.
- Dashboard tests: the finder's button href and the `ANSWERS_SUBMITTED` activity link.

### 10.6 Final pass
Typecheck, lint, `format:check`, tests and production build pass. Run the manual matrix below in a signed-in browser. Record what did not run.

**Manual matrix (uses spec 07/08/09 demo data):** owner submits answers, finder opens the review screen and sees both answers; approve and see the approved state; reject once and see the owner's form again with the note; reject three times and see the exhausted state; owner opens the review URL (404); signed out (404); a note of 201 characters is refused; double-click on Approve does nothing extra; phone width; keyboard only.

## Acceptance criteria
- [ ] The finder can open the review route for their own match and no one else can.
- [ ] Only the pending attempt's answers are shown; expected answers appear only in the finder's review state (per D2).
- [ ] Approve and reject go through `reviewAttempt` and update the match, reports and notifications as spec 09 specifies.
- [ ] The owner is notified of the decision in the app only; no contact details.
- [ ] The finder's "Review answers" button links to the new route; the owner's verify route is unchanged.
- [ ] No expected answer, decrypted answer or note text appears in logs, notifications or owner-visible responses.
- [ ] Typecheck, lint, `format:check`, tests and build pass.

## Out of scope
Handover and its one-time code (spec 11), closure screen, email or SMS, editing expected answers, appeals, reporting an abusive question, an answers history page, help desks, changing the owner's answer rules.

## Decisions (approved 2026-12-07)
- **D1 Design:** build from the rules and the design system. No Figma frame. Compare with the user's review after building.
- **D2 Expected answers:** the finder's own expected answers are shown beside the owner's answers on the review page only. Never sent to the owner, notifications, logs or other responses.
- **D3 Older attempts:** only the pending attempt's answers are shown.
- **D4 Copy:** the strings in "Screen states" above.
- **D5 Route:** `/matches/[id]/review`.
- **D6 Order:** sign off spec 09 first. Spec 10 starts after that sign-off.
