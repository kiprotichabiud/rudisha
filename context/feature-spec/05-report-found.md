# 05 · Report found item

**Status:** Approved (build now)
**Phase:** 4 · Reports
**Figma frames:** `07 · Report found, Private questions` (`6:41`) is the only designed step. Steps 1, 2 and 4 have **no Figma frame**. Build them by adopting the report-lost wizard (spec 04), as described below, and mark them "proposed".
**Depends on:** spec 04 done and verified (wizard shell, autosave, photo upload, `Report` and `ReportPhoto` tables, Vitest)

## Goal
A signed-in finder can publish a found-item report through a four-step wizard (Item → Where & when → Private questions → Review). The finder sets two or three private questions with expected answers so the real owner can later prove ownership. Answers are stored encrypted. No matching, no owner answering and no public listing yet.

## What is asked on each step
| Step | Fields | Figma |
|---|---|---|
| 1 · Item | Category, general item name (public), photos (private, up to 3), description (private), private details: brand, colour, marks or damage, serial or IMEI (all optional) | proposed |
| 2 · Where & when | Area, date found, time window, specific place (optional), radius | proposed (same as lost) |
| 3 · Private questions | 2 required questions + 1 optional, each with an expected answer; where the item is now | `6:41` |
| 4 · Review | Summary with Edit links, then publish | proposed |

## Read first
`AGENTS.md` and the files it lists, in order, then `feature-specs/04-report-lost.md` (this spec reuses almost everything in it). Open Figma frame `6:41` with `get_design_context` before building 5.6. Do not rebuild it from memory.

## How to design the missing steps (steps 1, 2 and 4)
Adopt the report-lost wizard. Reuse its layout, stepper, top bar, autosave, `Field`, `PhotoUploader`, preview card and tip pattern, the same spacing, type scale and tokens. Change only what the found flow needs:
1. Copy is written for the finder ("What did you find?", "Where did you find it?").
2. The item name must stay **general** (see rules below).
3. Step 3 is private questions, not the private-details step, so the private details move into step 1.
4. Keep each new screen visually consistent with `6:41` and `5:175`. Mark every proposed screen in a code comment, and list them in your report so they can be reviewed against Figma later.
Do not invent new fields beyond those listed in this spec.

## Before you start
1. Report what already exists: the wizard components, `Report` and `ReportPhoto` models, the storage layer, `lib/validation`, `server/services/reports.ts`, the test setup. Confirm spec 04 is done; if not, stop and report.
2. The human generates an encryption key before 5.1: `openssl rand -base64 32`, stored as `ANSWER_ENCRYPTION_KEY` in `.env.local` (never committed). If it is missing when you reach 5.1, stop and ask.

## Product rules for this spec
- **Public** (the live preview shows exactly these): report type, category, **title**, area, date. The found title is **general**, like "A black smartphone". It must not contain a model, brand, lock screen, marks or other identifying detail. Say so under the field.
- **Private** (never public, never before verification): photos, description, brand, colour, marks, serial or IMEI, specific place, time window, where the item is now, the questions and their answers.
- **The finder always reviews the owner's answers.** There is no staff or help-desk option, and no setting to choose a reviewer.
- **Answers are encrypted, not hashed**, because the finder must be able to read them later when reviewing. Figma's "STORED HASHED" chips and "stored as hashes" copy are outdated; use the replacement copy in 5.6.
- Contact details are never shown. Chat happens inside Rudisha after verification (a later spec).
- Status lifecycle used here: `DRAFT` → `OPEN`.
- Only the reporter can read, edit or publish their draft, photos and questions. Authorization is checked in the service.

## Work units
Do them in order. After each unit run its check, **stop and report**, and wait before starting the next.

### 5.1 Database and encryption
1. Add additively in a new migration (review the SQL before applying):
   - `ItemLocation` enum: `WITH_FINDER`, `LEFT_AT_PLACE`.
   - On `Report`: `itemLocation` (nullable, private), `itemLocationNote` (nullable, private; the name of the place where it was left). Comment each `// private`.
   - `VerificationQuestion`: `id` (uuid), `reportId` (→ `Report`, cascade delete), `position` (1 to 3), `prompt` (text), `expectedAnswerEnc` (text), `createdAt`; unique on `(reportId, position)`.
2. `lib/crypto/answers.ts`: `encryptAnswer(plain)` and `decryptAnswer(stored)` using AES-256-GCM with a random IV per value and the key from `ANSWER_ENCRYPTION_KEY`. Stored format carries a version prefix (for example `v1:iv:ciphertext:tag`, base64) so keys can be rotated later. Normalise answers before encrypting (trim only; do not lower-case, the finder reviews by eye). Fail loudly if the key is missing or not 32 bytes.
3. Add `ANSWER_ENCRYPTION_KEY=` (empty) to `.env.example`.
4. Vitest tests: round trip; two encryptions of the same text differ; tampered ciphertext fails; wrong key fails; missing key throws.
5. No decryption helper is exported to client code. It lives under `server/`.

**Check:** migration applies on a fresh and an existing database; crypto tests pass; `typecheck`, `lint`, `build` pass.

### 5.2 Validation and service for found reports
1. Generalise the report service from spec 04 so the same functions handle both types (for example `saveDraft(type, …)`). Lost behaviour and tests must not change.
2. Zod schemas in `lib/validation/report-found.ts`, reusing the lost schemas where identical:
   - Item: `categoryId`, `title` 3–80 characters (general), `description` optional up to 1000, `brand` up to 60, `color` up to 40, `distinguishingMarks` up to 300, `identifiers` up to 120.
   - Where & when: same as lost (area, date not in the future, same-day time window of at least 15 minutes, radius 200, 500, 1000 or 2000, `specificPlace` up to 120). Default radius for found is 200 m.
   - Questions: 2 to 3 items; each `prompt` 8–120 characters and `answer` 1–200 characters, trimmed; positions 1 to 3 without gaps; `itemLocation` required; `itemLocationNote` required (3–120) when `LEFT_AT_PLACE`.
   - Photos: same rules as lost.
3. Question persistence: replacing the set of questions is one transaction; answers are encrypted before they reach the database; a draft read returns decrypted answers **only to its reporter** and only through the owner-draft function.
4. Publish: validates everything, sets `OPEN` and `submittedAt` in one transaction.
5. Tests: question count limits, each length rule, `LEFT_AT_PLACE` needs a note, only the owner, only `DRAFT`, publish rejects an incomplete draft, answers are never stored in plain text (inspect what the repository receives), publish sets `OPEN`.

**Check:** `npm run test` passes (including all spec 04 tests); `typecheck`, `lint`, `build` pass.

### 5.3 Generalise the wizard for both report types
1. Make the wizard components take a `type` (`LOST` or `FOUND`) instead of being lost-only. Route `/reports/new/found` starts a found wizard. `/reports/[id]/edit?step=item|where-when|questions|review` serves a found draft (steps are `item|where-when|details|review` for lost). A draft opened under the wrong type's steps shows not-found.
2. The stepper takes its labels from the type: found = Item, Where & when, Private questions, Review.
3. Top bar: lost keeps the autosave status from spec 04. Found shows the Figma pill "REPORTING A FOUND ITEM" and the ghost "Save & exit" button, and also the same mono autosave status placed before the pill.
4. `ReportPreview` takes props for found: label "PUBLIC LISTING · WHAT EVERYONE SEES"; mint photo block (lost is peach) with the first two letters of the category in green and the chip "PHOTO HIDDEN"; chips "FOUND" and the category name (for example "PHONE"); the general title (placeholder "Your find"); mono line "{AREA} · {DAY MON}" with no radius; and four locked rows (cream, 14px radius, grey placeholder bar, 🔒): "Model and colour", "Lock screen" (phone only; other categories show "Contents or markings"), "Marks and damage", "Chat with you".
5. A `SecurityCard` (green, 32px radius) for found steps: mono "HIDDEN BY DESIGN", heading "Owners prove it. You stay safe.", three ticks: "Answers stored encrypted", "3 attempts per owner, per match", "Contact details are never shared. Chat stays inside Rudisha." It replaces the lost step's tip card on found steps.
6. Do not change lost behaviour. All spec 04 tests and checks must still pass.

**Check:** the lost wizard works exactly as before; `/reports/new/found` opens an empty found wizard with the right stepper, top bar, preview and security card; `typecheck`, `lint`, `test`, `build` pass.

### 5.4 Step 1 · Item (proposed)
Same layout and components as spec 04 step 1. Mark as "proposed, not in Figma".
- Pill "STEP 1 OF 4 · ITEM". Heading "What did you find?" ("find?" rust).
- **Category** chips. **What is it?** (title) with helper text: "Keep it general, like 'A black smartphone'. Everyone can see this, so leave out the model, lock screen or marks. You will use those for your private questions." Placeholder "e.g. A black smartphone".
- **Photos (optional, up to 3)** with the existing `PhotoUploader`. Helper text: "Only the verified owner can see your photos."
- **Describe it (optional)**: private textarea, helper "Used to find matches. Never shown publicly."
- A section "Private details (optional)": **Brand**, **Colour**, **Marks or damage**, **Serial number or IMEI**. Helper: "Only used for matching and for verification. Never shown publicly."
- Actions: ghost "←  Back" (to dashboard), dark "Continue to where & when  →".

**Check:** works in the wizard with autosave, preview and photos; `typecheck`, `lint`, `test`, `build` pass.

### 5.5 Step 2 · Where & when (proposed, same as lost)
Reuse the lost step 2 components (`LocationPicker`, radius radio group, date, time window, specific place). Changes: heading "Where did you find it?" ("find it?" rust); labels "Date found" and "Time window"; the radius question reads "HOW EXACT IS THE SPOT?" with the same four options and a default of 200 m; the specific-place placeholder reads "e.g. Sarit Centre, food court, near the escalator". Actions: ghost "←  Back", dark "Continue to private questions  →". The tip card is not shown on found steps (the security card replaces it).

**Check:** matches the lost step 2 layout; saves and validates; `typecheck`, `lint`, `test`, `build` pass.

### 5.6 Step 3 · Private questions (Figma `6:41`)
Build as in Figma, with these copy changes where Figma still shows help desks or hashing.
1. Pill "STEP 3 OF 4 · PRIVATE QUESTIONS". Heading "Ask what only the owner would know." ("only the owner" rust, 62px, `font-display`). Lead (replaces Figma's text): "Your answers are stored encrypted and only you can review what owners answer. Owners must pass these questions before they see your photos or can message you."
2. **Question cards** (white, 1px border, 26px radius, 24px padding, 14px gap): mono rust "QUESTION 1" and a "REQUIRED" chip (question 3 shows "OPTIONAL"); the question as an editable heading-style input (display font 26px); an **expected answer** input (cream fill, 1px border, 16px radius) with a mint chip "ENCRYPTED" on its right (Figma: "STORED HASHED"). Questions 1 and 2 are required; a third can be added with the dashed rust card "+  Add a third question (optional)" and removed with an "×" control.
3. **Suggested questions:** each card is pre-filled with a suggestion for the chosen category that the finder can edit or replace. Suggested prompts (proposed):
   - Phone: "What is on the phone's lock screen?", "Any scratches, stickers or marks?"
   - Wallet: "What cards or papers are inside?", "What colour is the wallet and any marks?"
   - Keys: "What is on the keyring?", "How many keys are there?"
   - Bag: "What is inside the bag?", "Any tags, stickers or marks?"
   - ID or documents: "What is the full name on it?" is **not allowed**; use "What colour is the holder or cover?" and "Where was it kept before?"
   - Laptop or tablet: "What stickers or marks are on it?", "What is on the screen or wallpaper?"
   - Clothing: "What size and brand is it?", "Any marks, tears or labels?"
   - Jewellery: "Any engraving or inscription?", "Describe the clasp or stones."
   - Other: "What is one detail not visible in the public listing?", "Any marks, damage or contents?"
   Never suggest asking for national ID numbers, phone numbers or other personal data.
4. **WHERE IS THE ITEM NOW?** card (white, 24px radius, mono label): radio options "I still have it with me" (default) and "I left it where I found it or with the place's owner or management". The second option shows a required text field "Name of the place" (private). Figma's "Dropped at Westlands Help Desk" is removed.
5. Remove Figma's "WHO REVIEWS THE ANSWERS?" card entirely. In its place, one muted line under the settings card: "You review the owner's answers. We will notify you when they answer."
6. Actions: ghost "←  Back" and dark "Review and publish  →" (validates questions and item location).
7. Side column: the found preview and security card from 5.3.

**Check:** side by side with the Figma screenshot at 1440px the layout and type match except the listed copy changes; questions save encrypted (inspect the database: no plain text); drafts reload with the finder's own answers decrypted; validation messages are inline; `typecheck`, `lint`, `test`, `build` pass.

### 5.7 Step 4 · Review and publish (proposed)
Same structure as lost step 4. Mark as proposed.
- Pill "STEP 4 OF 4 · REVIEW". Heading "Check it, then publish it." ("publish it." rust). Lead: "Owners will be able to find your report, but only verified owners see the details."
- Summary cards, each with an "Edit" link: **Item** (category, general title, description, brand, colour, marks, serial, photo thumbnails); **Where & when**; **Private questions** (each question with its answer visible to the finder, plus where the item is now). A mono line "HIDDEN FROM EVERYONE EXCEPT VERIFIED OWNERS" on private content.
- Actions: ghost "←  Back", primary "Publish found report  →". If anything is missing show a rose notice listing the steps to fix with links.
- On success: report becomes `OPEN`, redirect to `/dashboard?filed=found` with the toast "Found report published. Thank you. We will tell you when an owner shows up." Remove the query parameter after showing it.
- Disabled while pending; publishing an `OPEN` report returns a clear error and changes nothing.

**Check:** the full path works end to end; an incomplete draft cannot be published; a published report cannot be edited through the wizard; `typecheck`, `lint`, `test`, `build` pass.

### 5.8 Final pass
1. Test the matrix below at 1440, 1024, 768 and 390px.
2. Keyboard and screen reader: tab order, labels, radio groups, add and remove question controls, status announcements.
3. Confirm **no query or API returns questions, answers, photos or private fields to anyone but the reporter**, nothing public was added, and nothing sensitive is logged (answers, keys, photo URLs).
4. Confirm the database holds no plain-text answers.
5. Remove temporary code. Run `typecheck`, `lint`, `format:check`, `test`, `build`.
6. Update `context/progress-tracker.md`.

**Manual test matrix:** all of spec 04's flow tests for the found wizard; two questions only; three questions then remove the third; a one-character answer; a very short or very long question; switch category and see suggestions change; "left at a place" without a name; reload and resume with questions filled; another user opens the draft id; database inspection of answers; publish with a missing question; publish successfully; open the edit URL of the published report; the lost wizard still works.

## Acceptance criteria
- [ ] Migration adds `ItemLocation`, the two `Report` columns and `VerificationQuestion` without touching other models.
- [ ] Answers are encrypted with AES-256-GCM; no plain-text answer exists in the database, logs or client code; crypto tests pass.
- [ ] `/reports/new/found` works end to end and publishes an `OPEN` found report.
- [ ] Step 3 matches Figma `6:41` at 1440px apart from the listed copy changes (no help desk, no hashing wording, no reviewer choice).
- [ ] Steps 1, 2 and 4 follow the lost wizard and are marked proposed; each proposed screen is listed in the report.
- [ ] 2 required and 1 optional question work, including suggestions, add and remove.
- [ ] The title guidance keeps public titles general.
- [ ] The lost wizard and all spec 04 tests still pass.
- [ ] Only the reporter can read their draft, photos, questions and answers.
- [ ] No hardcoded hex or raw palette classes; no edits in `components/ui/*`; no help-desk wording.
- [ ] Layout holds at 390px with no horizontal scroll.
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build` pass; no secrets committed.
- [ ] Progress tracker updated.

## Out of scope
The owner answering questions, the finder reviewing answers, attempt counting, matching, notifications, the public listing and browse, editing or cancelling a published report, key rotation tooling, a real map, the dashboard "Your cases" list, help desks.

## Assumptions (confirm or change)
- Steps 1, 2 and 4 copy and fields are proposals adopted from report lost.
- The found title is general; the private details (brand, colour, marks, serial) move into step 1 because step 3 is questions.
- "Where is the item now?" has two options: with the finder, or left at a place (with its name). This replaces the help-desk option.
- Question suggestions per category are proposals.
- Photos are optional for found reports.
- The default radius for found is 200 m and it is not shown in the preview, as in Figma.
- The top bar shows both the "REPORTING A FOUND ITEM" pill and an autosave status.
- Encryption uses one key from the environment with a version prefix; rotation is a later task.
- Replacement copy for the lead, security ticks, chat row and toasts is mine and needs approval.

## Report format when done (after each unit, and at the end)
1. What you changed (files, packages, migrations).
2. What you assumed or could not verify, and a list of every proposed (non-Figma) screen or copy.
3. Output of `typecheck`, `lint`, `format:check`, `test`, `build`.
4. How it compares with Figma and any differences (include the display font you observed).
5. Anything to add to Decisions or Open questions in `progress-tracker.md`.