# 04 · Report lost item

**Status:** Approved (build now)
**Phase:** 4 · Reports
**Figma frames:** `06 · Report lost, Where & when` (`5:175`) is the only designed step. Steps 1, 3 and 4 have **no Figma frame**; this spec defines them (see 4.6 to 4.8) and they are marked "proposed".
**Depends on:** specs 00, 01, 02 done; onboarding page done (it created `User`, `Area` and `UserArea` and the Clerk-to-`User` helper)

## Goal
A signed-in owner can file a lost-item report through a four-step wizard (Item → Where & when → Private details → Review). The owner gives a category, a name, photos, a description, where and when it was lost, and private identifying details. The wizard autosaves a draft, shows a live preview of what finders will see, and on submit creates an `OPEN` lost report. No matching and no public listing yet.

## What is asked on each step
| Step | Fields | Figma |
|---|---|---|
| 1 · Item | Category, item name (public), photos (private, up to 3), description (private) | proposed |
| 2 · Where & when | Area, date, time window, specific place (optional), map with radius (200 m, 500 m, 1 km, 2 km) | `5:175` |
| 3 · Private details | Brand, colour, distinguishing marks, serial or IMEI, anything else only you would know (all optional) | proposed |
| 4 · Review | Summary of all steps with Edit links, then submit | proposed |

## Read first
`AGENTS.md` and the files it lists, in order. Open Figma frame `5:175` with `get_design_context` before building 4.5. Do not rebuild it from memory.

## Before you start
1. Report what already exists: `prisma/schema.prisma` models and migrations, the Clerk-to-`User` helper, the seeded `Area` rows, the placeholder `/dashboard`. This spec only **adds** what is missing; it must not change or recreate existing models.
2. If there is no Clerk-to-`User` helper or no `Area` data, stop and report.
3. **Photo storage provider (the human decides before unit 4.6).** Units 4.1 to 4.5 do not need it. If no provider and credentials are given when you reach 4.6, stop, report, and wait.

## Product rules for this spec
- **Public to finders** (the live preview shows exactly these): report type, category, **title**, area, location radius, date.
- **Private** (never shown publicly or before verification): photos, description, specific place, time window, brand, colour, distinguishing marks, serial or IMEI, private notes.
- The title is public. Tell the owner so on step 1. The description is private: it is used for matching and shown only after verification.
- Status lifecycle used here: `DRAFT` → `OPEN`. Other statuses exist in the enum for later specs.
- Only the reporter can read, edit or submit their draft, and only the reporter can see their photos. Authorization is checked in the service, not only in the UI.
- Location uses **area + radius + optional specific place text**. There are no coordinates in this spec (see Assumptions).
- Photos are private files in private storage. They are never served by a public URL.

## Work units
Do them in order. After each unit run its check, **stop and report**, and wait before starting the next.

### 4.1 Database: categories, reports and photos
1. Add enums and models **additively** in a new migration (use `prisma migrate dev`; review the generated SQL before applying):
   - `ReportType`: `LOST`, `FOUND`.
   - `ReportStatus`: `DRAFT`, `OPEN`, `MATCHED`, `VERIFYING`, `HANDOVER`, `CLOSED`, `CANCELLED`, `EXPIRED` (all values now, so later specs need no enum migration).
   - `Category`: `id` (uuid), `slug` (unique), `name`, `active` (default true).
   - `Report`: `id` (uuid), `type`, `status` (default `DRAFT`), `reporterId` (→ `User`), `categoryId` (nullable → `Category`), `areaId` (nullable → `Area`), `title` (nullable, public), `occurredOn` (date, nullable, public), `windowStart` and `windowEnd` (times, nullable, private), `locationRadiusM` (int, default 500), `specificPlace`, `description`, `brand`, `color`, `distinguishingMarks`, `identifiers`, `privateNotes` (all nullable, private), `submittedAt` (nullable), `createdAt`, `updatedAt`. Index on `(reporterId, status)` and on `(type, status, areaId, categoryId)`.
   - `ReportPhoto`: `id` (uuid), `reportId` (→ `Report`, cascade delete), `storageKey` (unique), `contentType`, `sizeBytes`, `position` (int), `createdAt`; unique on `(reportId, position)`.
   - Draft rows allow nullable fields; completeness is enforced when submitting (4.2), not by the database.
   - A comment above each `Report` field says `// public` or `// private`.
2. Seed categories (idempotent, in the existing seed): Phone, Wallet, Keys, Bag, ID or documents, Laptop or tablet, Clothing, Jewellery, Other. (Proposed list; Figma's "Ph" initials imply Phone exists.)
3. Do not add coordinates, `Match` or any later-spec table.

**Check:** migration applies on a fresh database and on the existing one; seed runs twice with no duplicates; `typecheck`, `lint`, `build` pass.

### 4.2 Validation, service and tests
1. Zod schemas in `lib/validation/report-lost.ts`, one per step plus a full "ready to submit" schema:
   - Item: `categoryId` (exists, active), `title` 3–80 characters trimmed, `description` optional up to 1000 characters.
   - Where & when: `areaId` (exists), `occurredOn` (not in the future, in `Africa/Nairobi`), `windowStart` and `windowEnd` (same day, start before end, at least 15 minutes apart), `locationRadiusM` one of 200, 500, 1000, 2000, `specificPlace` optional up to 120 characters.
   - Private details: `brand` up to 60, `color` up to 40, `distinguishingMarks` up to 300, `identifiers` up to 120, `privateNotes` up to 1000; all optional.
   - Photos: at most 3 per report; content type one of `image/jpeg`, `image/png`, `image/webp`; at most 5 MB each.
2. `server/services/reports.ts` with: `saveLostDraft(userId, reportId | null, partialData)` (creates the draft on first save, then updates; only while `DRAFT`; validates only the fields sent), `getOwnDraft(userId, reportId)`, `submitLostReport(userId, reportId)` (checks the full schema, sets `OPEN` and `submittedAt` in one transaction). Typed errors: `NotFound`, `Forbidden`, `InvalidState`, `ValidationFailed`.
3. Server actions wrapping the service (parse input, `auth()`, call service, return a typed result). No Prisma in actions or components.
4. **Add Vitest** (approved for this spec) with a minimal config and a `test` script. Unit tests for: every schema (valid, invalid, edge cases such as a future date, equal start and end, a fourth photo, a wrong content type), "only the owner", "only DRAFT can be edited", "submit rejects an incomplete draft", "submit sets OPEN". Use plain functions or mocks for the service tests; no new database is required.
5. Add the `test` script to the commands list in `AGENTS.md`.

**Check:** `npm run test` passes; `typecheck`, `lint`, `build` pass.

### 4.3 Wizard shell and autosave
Route `/reports/new/lost` starts the wizard; once a draft exists the URL becomes `/reports/[id]/edit?step=item|where-when|details|review`. These routes are protected (not on the public allow-list).
1. Components in `components/reports/`: `WizardTopBar` (Figma `5:176`: logo left; mono autosave status and a ghost "Save & exit" button right), `Stepper` (Figma `5:187`: four steps with 32px dots, done = orange with ✓, current = ink with number, upcoming = outlined with muted number, connecting 2px lines orange or line colour, labels Item, Where & when, Private details, Review), `ReportPreview` and `ReportTip` (built in 4.5), and a `WizardLayout`: form column 760px and side column filling the rest, 64px gap, 80px gutters at 1440px.
2. State: the form holds the whole draft in client state. Moving between steps saves the current step first. The draft row is created on the first save (not on page load).
3. Autosave: debounced save about 1.5 seconds after the last change, plus on step change and on "Save & exit". The top bar shows mono text: `SAVING…`, `AUTOSAVED · HH:MM` (Nairobi time), or `NOT SAVED · TRY AGAIN` with a retry on failure. Do not lose typed input if a save fails.
4. "Save & exit" saves, then goes to `/dashboard`. Step 1 "Back" goes to `/dashboard`.
5. Opening `/reports/[id]/edit` for a report that is not the user's, not found, or not `DRAFT` shows a not-found page (no information leak).
6. Below 1024px the side column moves under the form; the stepper shows "Step n of 4" and the current label only.

**Check:** a draft is created on first save and survives reload; another user's id gives not-found; save failure shows the error state; `typecheck`, `lint`, `test`, `build` pass.

### 4.4 Step navigation and shared fields
1. Add shadcn `select`, `popover`, `calendar`, `textarea`, `radio-group` and `sonner` with the CLI (never edit `components/ui/*`).
2. Reuse `Field` and `Pill` from earlier specs; add a `FieldTextarea` wrapper (same look as `Field`, 16px radius, white fill, shows a character counter near the limit).
3. Wire the stepper and Back/Continue buttons so each step validates its own schema on Continue (inline errors under the right field) while still allowing a partial draft to be saved.

**Check:** moving through four empty placeholder steps works, keeps data, and shows errors correctly; `typecheck`, `lint`, `test`, `build` pass.

### 4.5 Step 2 · Where & when (Figma `5:175`)
Build exactly as in Figma; take any spacing or size from the frame.
1. Pill "STEP 2 OF 4 · WHERE & WHEN". Heading "Where did you last have it?" ("last have it?" in rust, 64px, `font-display`).
2. Row of three fields (equal width): **Area** (shadcn Select; the eight areas from the database; default = the user's first onboarding area if any), **Date** (shadcn Popover + Calendar, shown like "Sat 14 Nov 2026", default today, future dates disabled), **Time window** (control showing "13:00 – 15:00"; opens a popover with From and To time inputs; default is a two-hour window ending at the current time rounded to the half hour).
3. **Specific place (optional)** text field, placeholder "e.g. Sarit Centre, food court".
4. `LocationPicker`: a schematic map block (250px high, mint at 50%, 26px radius) with white road bars, a pin and a dashed radius circle, plus a black chip "{AREA} · WITHIN {RADIUS}" bottom left. It is **illustrative**, not a real map. Circle diameter by radius: 200 m = 90px, 500 m = 190px, 1 km = 300px, 2 km = 420px (clipped by the block). Draw it with SVG or CSS from Figma frame `5:224`; export any needed image assets with `curl -L` into the project (the Figma asset URLs expire).
5. "HOW SURE ARE YOU?" row (mono label + four pill buttons 200 m, 500 m, 1 km, 2 km). One selected (orange); default 500 m. Use a radio group so it is keyboard accessible.
6. Actions: ghost "←  Back" (to step 1) and dark "Continue to private details  →" (validates this step, saves, goes to step 3).
7. Side column: **ReportPreview** (white card, 32px radius, 26px padding): mono "LIVE PREVIEW · WHAT FINDERS SEE"; peach 170px photo block showing the first two letters of the category name (for example "Ph" for Phone) in the display font with a white chip "PHOTO STAYS PRIVATE" (it never shows the owner's real photo); chips "LOST" (sand) and "SUGGESTED MATCHES: 0" (peach, rust text); the title in display font (placeholder "Your item" while empty); mono line "{AREA} · WITHIN {RADIUS} · {DAY MON}" uppercase; and a cream locked box with 🔒 and the text below. **ReportTip** (green card): mono "TIP", heading "The more precise the place, the sooner we match.", body "Reports with a place and a 2-hour window get matched about twice as fast."
   - Locked box text: "Colour of case, lock screen and IMEI stay hidden." when the category is Phone; for every other category "Your private details stay hidden from finders."
   - The preview updates live as fields change and appears on all four steps.

**Check:** side by side with the Figma screenshot at 1440px the layout, spacing and type match; validation errors appear inline under the right field; radius chips and map circle stay in sync; `typecheck`, `lint`, `test`, `build` pass.

### 4.6 Photo storage and upload (needs the storage decision)
**Stop here if no provider and credentials have been given.**
1. Create `server/storage/` with a small interface and one S3-compatible implementation for the chosen provider: `createUploadUrl(key, contentType, maxBytes)`, `createReadUrl(key, ttlSeconds)`, `deleteObject(key)`, `headObject(key)`. The bucket is **private**. Add the provider's variables to `.env.example` (names only) and read them from the environment.
2. Object keys are unguessable: `reports/{reportId}/{uuid}.{ext}`. Never put an owner's name, email or the original file name in a key.
3. Server actions: `requestPhotoUpload(reportId, contentType, sizeBytes)` (owner of a `DRAFT` only, fewer than 3 photos, allowed type and size, returns a short-lived upload URL and key), `confirmPhotoUpload(reportId, key)` (checks the object exists with the expected size and type, then creates `ReportPhoto` with the next position), `removePhoto(reportId, photoId)` (deletes the row and the object), `getPhotoUrls(reportId)` (owner only; read URLs valid for a few minutes, assumed 5 minutes).
4. Uploads go straight from the browser to storage using the upload URL, not through the app server.
5. A photo is only linked to the report after `confirmPhotoUpload`. Uploaded objects that never get confirmed are orphans; note in the report how they will be cleaned up later (a scheduled sweep belongs to a later spec).
6. Never log upload or read URLs, keys or file contents.
7. Tests (Vitest) for the rules: fourth photo rejected, wrong type rejected, oversize rejected, another user rejected, non-draft rejected, unconfirmed key rejected.

**Check:** upload, list, remove and read work against the real provider in development; a different signed-in user cannot read or delete the photo; the bucket has no public access; `typecheck`, `lint`, `test`, `build` pass.

### 4.7 Step 1 · Item (proposed, no Figma)
Same layout, stepper, top bar and side column as 4.5. Mark the step in a code comment as "proposed, not in Figma".
- Pill "STEP 1 OF 4 · ITEM". Heading "What did you lose?" ("lose?" rust). Lead: "Tell us what it is and add photos if you have any."
- **Category**: single-choice chips for the active categories.
- **What is it called?** (title) with helper text: "Finders can see this. Leave out anything only you would know, like a lock screen or serial number." Placeholder "e.g. Black Samsung Galaxy A54".
- **Photos (optional, up to 3)**: a `PhotoUploader` component. A dashed drop area with an "Add photos" button (works with the camera and gallery on phones: `accept` for JPEG, PNG and WebP, `multiple`), thumbnails in a row with a remove button each, a per-photo progress state, and clear errors ("That file is too large", "Please use a JPEG, PNG or WebP photo", "Upload failed. Try again" with a retry). Helper text: "Only you can see your photos until you prove the item is yours."
  - Before upload, resize on the device to at most 1600px on the long edge and re-encode as JPEG at about 82% quality. This saves mobile data and removes photo metadata such as location. If a file cannot be read, show the error above.
  - Show thumbnails to the owner from short-lived read URLs. The preview card keeps its placeholder.
- **Describe it (optional)**: textarea, 1000 characters, placeholder "Colour, size, what was in it, anything that helps us match it." Helper text: "Used to find matches. Never shown publicly."
- Actions: ghost "←  Back" (to dashboard), dark "Continue to where & when  →".

**Check:** the step works inside the wizard with autosave and preview; photos upload, show, remove and survive reload; inputs have labels and visible focus; `typecheck`, `lint`, `test`, `build` pass.

### 4.8 Step 3 · Private details and Step 4 · Review (proposed, no Figma)
**Step 3 · Private details**
- Pill "STEP 3 OF 4 · PRIVATE DETAILS". Heading "What would only the owner know?" ("only the owner know?" rust). Lead: "These stay hidden from everyone until you prove the item is yours."
- Optional fields: **Brand**, **Colour**, **Distinguishing marks** (textarea; placeholder "Scratches, stickers, engraving, repairs"), **Serial number or IMEI**, **Anything else only you would know** (textarea). Small note: "The more you add, the better we can match."
- Actions: ghost "←  Back", dark "Continue to review  →". All fields are optional.

**Step 4 · Review**
- Pill "STEP 4 OF 4 · REVIEW". Heading "Check it, then send it." ("send it." rust). Lead: "We will watch for matches every hour and tell you when one looks likely."
- Three summary cards (white, 28px radius): **Item** (category, title, description, photo thumbnails), **Where & when** (area, date, time window, specific place, radius), **Private details** (the filled fields, or "Nothing added"), each with an "Edit" link to its step. A mono line on private content: "HIDDEN FROM FINDERS".
- Actions: ghost "←  Back", primary "File lost report  →". Submit runs the full validation; if anything is missing show a rose notice listing the steps to fix with links.
- On success: the report becomes `OPEN`, redirect to `/dashboard?filed=lost`, which shows a toast "Lost report filed. We will watch for matches every hour." (shadcn Sonner). Remove the query parameter after showing the toast.
- Double-click safe: the submit button is disabled while pending, and submitting an already `OPEN` report returns a clear error without changing data.

**Check:** full path works end to end; an incomplete draft cannot be submitted; a submitted report cannot be edited through the wizard; `typecheck`, `lint`, `test`, `build` pass.

### 4.9 Final pass
1. Test the matrix below at 1440, 1024, 768 and 390px.
2. Keyboard and screen reader: tab order, labels on every control, radio group, popovers and the photo uploader operable, focus visible, status text announced politely.
3. Confirm **no public query exists** that returns report fields or photos (none should be added in this spec) and that no private field, key or URL is logged.
4. Remove temporary code. Run `typecheck`, `lint`, `format:check`, `test`, `build`.
5. Update `context/progress-tracker.md`.

**Manual test matrix:** start a new report; autosave after typing; reload and resume; save & exit; edit another user's draft id; future date; end before start; each radius option; change category and see the preview change; upload one, three and four photos; a PDF; a very large photo; remove a photo; upload on a slow connection; photo URL opened by another signed-in user and while signed out; submit with a missing field; submit successfully; open the edit URL of the submitted report; double-click submit; network failure while autosaving.

## Acceptance criteria
- [ ] Migration adds enums, `Category`, `Report` and `ReportPhoto` without touching existing models; seed is idempotent.
- [ ] Step 2 matches Figma frame `5:175` at 1440px (differences listed in the report).
- [ ] Steps 1, 3 and 4 are built from the proposed copy and marked as proposed.
- [ ] Step 1 has category, title, photos (up to 3) and description; step 3 has brand, colour, marks, serial or IMEI and notes.
- [ ] Photos are private: uploaded to a private bucket, resized on the device, shown only to the owner through short-lived URLs, never public.
- [ ] Autosave works, shows its status, and never loses input on failure.
- [ ] A user can only read or edit their own draft and photos; others get not-found.
- [ ] Submit validates fully, sets `OPEN` and `submittedAt` in a transaction, then redirects with a toast.
- [ ] Public/private comments exist on every `Report` field; no public query was added.
- [ ] Vitest runs; schema, service and photo rules are tested; `AGENTS.md` lists the `test` command.
- [ ] No hardcoded hex or raw palette classes; no edits in `components/ui/*`; no help-desk wording.
- [ ] Layout holds at 390px with no horizontal scroll.
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build` pass; no secrets committed.
- [ ] Progress tracker updated.

## Out of scope
A real map and coordinates, editing or cancelling a submitted report, a drafts list, the found-item wizard, the dashboard "Your cases" list, public listing of photos, orphan cleanup job, matching, notifications, help desks.

## Assumptions (confirm or change)
- Steps 1, 3, 4 copy and fields are proposals; Figma has only step 2.
- Photos: optional, up to 3, JPEG, PNG or WebP, up to 5 MB after resizing; read URLs last about 5 minutes. HEIC is not accepted.
- The description and photos are private; only the title is public.
- Category list is a proposal.
- The Figma map is illustrative; v1 stores area + radius + place text only. A map provider and coordinates are a later decision.
- A time window must stay within one day (no crossing midnight) and the date cannot be in the future. There is no limit on how far back it can be.
- Server actions are used for saves; Vitest is the test runner.
- The tip's "about twice as fast" figure is from Figma and unverified; confirm or reword.
- The wizard creates a draft only on first save; there can be several drafts per user and no list of them yet.
- "Back" on step 1 goes to `/dashboard`, which is still a placeholder.
- The storage provider is S3-compatible and chosen by the human before 4.6.

## Report format when done (after each unit, and at the end)
1. What you changed (files, packages, migrations).
2. What you assumed or could not verify.
3. Output of `typecheck`, `lint`, `format:check`, `test`, `build`.
4. How it compares with Figma and any differences (include the display font you observed).
5. Anything to add to Decisions or Open questions in `progress-tracker.md`.