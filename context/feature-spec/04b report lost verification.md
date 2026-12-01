# 04b · Report lost: fixes, verification and photos in Postgres

**Status:** Approved (build now)
**Phase:** 4 · Reports
**Purpose:** Spec 04 is built but **not verified complete**. This spec (1) moves photo storage from Vercel Blob into PostgreSQL through Prisma, (2) fixes what is broken, and (3) proves the whole feature works. It adds no new features. Spec 05 starts only after this is signed off.
**Depends on:** spec 04 code in the repo
**Blocks:** spec 05 (report found)

## Decision: photos live in the database
Photos are stored as bytes in PostgreSQL (`bytea`, Prisma `Bytes`) in their own table, and are read only through an authenticated app route. Vercel Blob is dropped. Why: one fewer service and secret, no public-or-private store to get wrong, and access control lives in our code. Costs to accept: photos make the database and its backups bigger, and bytes must never be loaded by accident. Mitigations are in 4b.2. Because only one small photo service touches the bytes, moving to object storage later is a contained change.

## What we know so far (from the Codex report)
- Passing: `typecheck`, production `build`, and all 13 Vitest tests.
- Lint passes with one warning: a plain `<img>` in the review-step thumbnails.
- Photo code currently targets Vercel Blob with the token `LOST_FOUND_READ_WRITE_TOKEN`; that token was never verified.
- `prettier` fails on `.env.example`, so the targeted format command must exclude it.
- The signed-in photo upload and publish flow was **never exercised**.
- Spec 04's end-to-end test matrix was never run.

## Read first
`AGENTS.md` and the files it lists, in order, then `feature-specs/04-report-lost.md`. Photo rules in spec 04 still apply (up to 3 photos, JPEG, PNG or WebP, private, owner only) except where this spec changes them.

## Rules for this spec
- Do not add features. Fix, migrate and verify only.
- Never log photo bytes, secrets or file contents.
- Do not mark anything verified without evidence (command output or a test the human ran). Say "not verified" instead.
- Do not add a new dependency without asking. Image decoding libraries are **not** approved.
- Stop and report after each unit.

## Work units

### 4b.1 Baseline audit (read-only)
Change nothing. Produce a table mapping every unit (4.1 to 4.9) and every acceptance criterion in `04-report-lost.md` to one status: **Verified** (with evidence), **Built, not verified**, **Missing** or **Broken**. Include which files implement it, which tests cover it, and which of spec 04's rules have no test. List every file, dependency, script and environment variable that mentions Vercel Blob or `LOST_FOUND_READ_WRITE_TOKEN`. Confirm every `Report` field has a `// public` or `// private` comment.

**Check:** the table is complete and honest. No code changed.

### 4b.2 Move photos into PostgreSQL
1. **Schema** (new migration; review the SQL before applying):
   - `ReportPhoto` keeps metadata only: `id`, `reportId` (cascade delete), `contentType`, `sizeBytes`, `position`, `createdAt`; unique on `(reportId, position)`. Remove `storageKey`.
   - New `ReportPhotoData`: `photoId` (primary key and foreign key to `ReportPhoto`, cascade delete), `bytes` (`Bytes`). Keeping bytes in a separate table means listing photos or loading a report can never pull image data by accident.
   - If any `ReportPhoto` rows already exist, stop and report how many, and wait for approval before dropping `storageKey`. Photos in Blob are not migrated; the human decides whether to discard them.
2. **Photo service** `server/services/photos.ts`, the only code that touches `ReportPhotoData`:
   - `addPhoto(userId, reportId, bytes)`: signed-in reporter only; report must be a `DRAFT`; fewer than 3 photos; size at most **1,500,000 bytes**; the type is decided by inspecting the first bytes (JPEG, PNG or WebP signatures), **not** by the declared content type; anything else is rejected. The next free position is chosen inside a transaction and the unique constraint decides races (retry once, then a clear error).
   - `listPhotos(userId, reportId)`: metadata only, never bytes.
   - `getPhotoBytes(userId, photoId)`: owner only; the single place that selects `bytes`.
   - `removePhoto(userId, reportId, photoId)`: owner of a `DRAFT` only.
   - Typed errors as in spec 04 (`NotFound`, `Forbidden`, `InvalidState`, `ValidationFailed`).
3. **Route handlers** (replace the Blob upload-token and confirm routes):
   - `POST /api/reports/[reportId]/photos`: one photo per request. Reject early when `Content-Length` is over the limit. Returns metadata only.
   - `GET /api/reports/[reportId]/photos/[photoId]`: reporter only. For anyone else, signed out or signed in, return a plain 404 with no detail. Headers: `Cache-Control: private, no-cache`, the sniffed `Content-Type`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, and a strong `ETag` so repeat views return 304.
   - `DELETE` on the same path.
4. **Client:** `PhotoUploader` keeps its UI and behaviour, resizes on the device to at most 1600px on the long edge as JPEG (about 82% quality; lower the quality in steps until the file is under the limit), then sends the photo to the POST route. Show upload progress, clear errors for too large, wrong type and failed upload with a retry. Thumbnails load from the GET route.
5. **Remove Blob completely:** the `@vercel/blob` dependency, `server/storage/*` Blob code, the token variable in `.env.example`, any Blob script, and every reference found in 4b.1. Confirm with a repository-wide search that nothing remains. The human also deletes the Blob store and revokes its token in Vercel.
6. **Tests (Vitest, mock the database client):** fourth photo rejected; file over 1,500,000 bytes rejected; wrong signature rejected even when the declared type says image; another user rejected; non-draft rejected; `listPhotos` and report queries never request `bytes`; `getPhotoBytes` is the only function that does; remove deletes data and metadata together.

**Check:** `typecheck`, `lint`, `test`, `build` pass; a photo uploads, shows, survives reload and can be removed locally; a repository search finds no Blob reference.

### 4b.3 Photo flow review and fixes
Review the photo code against these requirements and fix any gap. Report each as pass or fixed.
1. Every photo operation checks signed in, reporter, `DRAFT` (for writes) and the limits, in the service and not only in the UI.
2. Non-owners and signed-out visitors get the same plain 404 for any photo address; no response reveals that a photo exists.
3. Deleting a draft or report removes its photos and data (cascade). A removed photo leaves no row in either table.
4. No query other than `getPhotoBytes` selects `bytes`; the review step and preview use metadata and the GET route only.
5. Nothing logs bytes, file names or request bodies.
6. Note the database growth implication in the report: roughly 200 to 500 KB per photo after resizing, at most 3 photos per report.

**Check:** a short written review with each point marked pass or fixed; `typecheck`, `lint`, `test`, `build` pass.

### 4b.4 Fix the lint warning
Replace the plain `<img>` in the review thumbnails. Next's image optimizer fetches images server-side without the user's cookies, so it cannot load a private route. Use `next/image` with `unoptimized` and explicit `width` and `height`; if that does not fit, use `<img>` with one narrowly scoped, commented `eslint-disable-next-line` explaining that the source is a private same-origin route. No blanket disables. Add meaningful `alt` text.

**Check:** `npm run lint` reports zero warnings and zero errors.

### 4b.5 Fix formatting scripts
Add `.env*` to `.prettierignore` (create it if missing) so Prettier never touches env files. Make sure `format` and `format:check` do not target env files and that `format:check` passes on the whole repo.

**Check:** `npm run format:check` passes without special arguments.

### 4b.6 Test audit and gap fill
1. List every Vitest test by name and map it to the spec 04 rules: schemas (valid, invalid, edge cases such as a future date, equal start and end), service rules (only the owner, only `DRAFT` is editable, an incomplete draft cannot be submitted, submit sets `OPEN`), and the photo rules from 4b.2.
2. Add tests for any rule without one. Do not weaken or delete existing tests (tests for the removed Blob code are replaced by the photo-service tests).

**Check:** `npm run test` passes and the mapping shows every listed rule covered.

### 4b.7 End-to-end verification (human runs, Codex supports)
Codex cannot sign in. The human runs the checklist in a browser with a real development account, on desktop and a phone-width window, and reports each row as PASS, FAIL or NOT RUN with a short note. Codex prepares the app, fixes any FAIL, and asks for a rerun.

| # | Test | Expected |
|---|---|---|
| 1 | Open `/reports/new/lost`, fill step 1, wait 2 seconds | Status reads AUTOSAVED with a time; a draft exists |
| 2 | Reload the edit URL | All fields and the step are restored |
| 3 | Upload 1 photo, then 3, then try a 4th | 3 allowed; the 4th refused with a clear message |
| 4 | Upload a PDF; a text file renamed to `.jpg`; a very large photo | PDF and fake image refused; the large photo is resized and accepted |
| 5 | Reload after uploading | Thumbnails are still there |
| 6 | Remove a photo | Thumbnail disappears and stays gone after reload |
| 7 | Copy a photo's address and open it in a signed-out window | Not found; no image |
| 8 | Open it signed in as a **different** user | Not found; no image |
| 9 | Step 2: future date; end before start | Inline errors; cannot continue |
| 10 | Step 2: change each radius option | Chip, map circle and preview stay in sync |
| 11 | Step 2: compare with Figma frame `5:175` at 1440px | Matches; differences listed |
| 12 | Step 3 optional fields empty, then Continue | Allowed |
| 13 | Step 4: submit with a missing required field | Rose notice with links to fix |
| 14 | Step 4: submit successfully | Redirects to `/dashboard?filed=lost` with a toast; status OPEN in the database |
| 15 | Open the edit URL of the submitted report | Not found (not a draft) |
| 16 | Double-click the submit button | One report only; no error shown |
| 17 | Turn the network off while typing | NOT SAVED · TRY AGAIN shown; input kept; works after reconnect |
| 18 | Another user opens your draft's edit URL | Not found |
| 19 | Phone-width window | No horizontal scroll; stepper compact; side column below the form |
| 20 | Keyboard only through the whole wizard | Every control reachable; focus visible |

**Check:** every row is PASS, or each FAIL is fixed and re-tested.

### 4b.8 Docs, tracker and sign-off
1. Confirm `architecture-context.md`, `.env.example` and `progress-tracker.md` describe photos in PostgreSQL and mention no Blob token.
2. Mark spec 04 **Done** in the tracker only if the acceptance criteria below hold with evidence. Otherwise leave it "Built, not verified" and list what remains.

**Check:** `typecheck`, `lint` (zero warnings), `format:check`, `test`, `build` all pass.

## Acceptance criteria
- [ ] Photos are stored only in PostgreSQL (`ReportPhotoData.bytes`); no Vercel Blob dependency, code, script or environment variable remains.
- [ ] Bytes are selected only by `getPhotoBytes`; listing photos and loading reports never touch them (tested).
- [ ] Upload accepts at most 3 photos of at most 1,500,000 bytes each, decided by file signature (JPEG, PNG, WebP), reporter only, `DRAFT` only.
- [ ] A different user and a signed-out visitor both get a plain 404 for a photo; responses carry the private cache, `nosniff` and sandbox headers.
- [ ] Deleting a photo, draft or report removes the bytes and metadata.
- [ ] Lint has zero warnings; `format:check` passes without special arguments.
- [ ] Every spec 04 rule listed in 4b.6 has a test, and all tests pass.
- [ ] The 20-row end-to-end checklist is complete with every row PASS.
- [ ] Spec 04's other acceptance criteria are each marked verified with evidence in the report.
- [ ] Architecture context, `.env.example` and the tracker match reality.

## Out of scope
New features, found-report work, a real map, photos on the public listing, image decoding or virus scanning, moving to object storage, deployment.

## Assumptions (confirm or change)
- The 1,500,000-byte limit per photo and 3 photos per report are proposals; at most about 4.5 MB per report.
- Signature checks (not full image decoding) are enough for the pilot, because photos are only ever shown back to their owner with `nosniff` and a sandbox header.
- Existing Blob photos, if any, are test data and can be discarded (the unit asks first).
- Database size and backup limits of the chosen Postgres host are acceptable for a pilot; revisit before launch.
- The end-to-end checklist is run by a person because no browser-test tool is installed.

## Report format when done (after each unit, and at the end)
1. What you changed (files, scripts, migrations) or found (for read-only units).
2. What you assumed or could not verify.
3. Output of `typecheck`, `lint`, `format:check`, `test`, `build`.
4. For 4b.1 and 4b.7, the full status table.
5. Anything to add to Decisions or Open questions in `progress-tracker.md`.