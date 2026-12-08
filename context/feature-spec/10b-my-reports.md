# 10b · My reports: list and report detail

**Status:** Approved by user on 2026-12-07 (list and detail, owner only). Implementation started the same day under the defaults in "Assumptions".
**Phase:** 6 · Verification (side work; does not change verification or matching)
**Figma frames:** none. Both screens are **proposed**, built from the dashboard case card, the matches list and the report wizard review cards.
**Depends on:** specs 04b, 05, 06 (reports, photos, dashboard) and 08 (matches list pattern). Numbered `10b` because spec 10 is reserved for the finder's review.

## Goal
An owner can see every report they have filed or started, open any one of them, and read back what they gave us: public fields, their private details, and their photos. Drafts can be continued from the list. Nothing else changes: no editing of a submitted report, no cancelling, no new statuses.

## Product rules for this spec
1. **Owner only.** The list and the detail show only reports where `reporterId` is the signed-in app user. Any other report, a missing report, or a signed-out visitor gets not-found (`notFound()`), with no detail that the report exists.
2. **Owner may see their own private fields** (description, brand, colour, marks, identifiers, private notes, specific place, time window, photos). The "hidden from everyone else" rule still holds: nothing on these screens is shown to anyone but the owner.
3. **Found reports:** the detail shows the owner's own questions as **prompts only**. Expected answers are never selected or shown here, even though the owner wrote them. Answers are encrypted; the detail says so.
4. **Lists use a minimal `select`** (no description, brand, identifiers, notes or photos). Only the detail loads private fields, and only for one report.
5. **No editing or cancelling** of submitted reports. The only edit path is the existing wizard, and only for `DRAFT` (`/reports/[id]/edit`).
6. No help-desk, partner or staff wording.
7. No hardcoded hex or raw palette classes; no edits in `components/ui/*`.

## Screens (proposed)

### List: `/reports`
- Pill "YOUR REPORTS". Heading "My reports" (display type, same scale as "Your matches").
- Tabs as links with `?type=lost|found` (none = all), counts for All / Lost / Found. Same pattern as the dashboard.
- One card per report, like the dashboard case card: initials thumbnail, title (or "Untitled draft"), mono line "{AREA} · {DAY MON}" or "SAVED {time}" for drafts, the status chip, and one button:
  - Draft: ghost "Continue" → `/reports/[id]/edit`.
  - Submitted: ghost "Open" → `/reports/[id]`.
- Statuses with no dashboard stage (`CANCELLED`, `EXPIRED`) are shown with their status word as a neutral chip and no button.
- Newest first, at most 50 reports, no pagination (noted as a limit).
- Empty state: "No reports yet." with buttons "Report lost" and "Post a found item".

### Detail: `/reports/[id]`
- Pill "{LOST|FOUND} REPORT" and the status chip (same chip mapping as the dashboard).
- Heading: the title (display type), or "Untitled draft".
- Two columns on desktop, stacked below 1100px:
  - **Public card** (what others would see): type, category, title, area, date. Labelled "What finders see".
  - **Your private details**: description, brand, colour, marks, identifiers, notes, specific place, time window, radius; for found also "where the item is" (`itemLocation` and note). Labelled "Only you can see this".
  - **Photos**: thumbnails from the owner-only photo route. Empty state "No photos."
  - **Questions** (found only): prompts in order, with "Answers are encrypted and only the owner who verifies can be asked them." No answers shown.
- Actions: "Back to my reports" (ghost); for `DRAFT` "Continue editing" (dark) → edit route; for `MATCHED` a dark "See matches" → `/matches`; otherwise a ghost "Back to dashboard".
- Timestamps in `Africa/Nairobi`.

## Work units
Do them in order. Each has a check.

### 10b.1 Owner-only data service and tests
`server/services/my-reports.ts`:
1. `listMyReports(userId, { type? })`: minimal `select` (id, type, status, title, occurredOn, submittedAt, createdAt, updatedAt, area name, category name and slug), `where: { reporterId, type? }`, `orderBy: updatedAt desc`, `take: 50`.
2. `getMyReport(userId, reportId)`: `findFirst({ where: { id, reporterId: userId } })`; not found → throws `NotFound`. Selects the owner's private fields, category and area names, found questions as `{ position, prompt }` only, and `itemLocation`/`itemLocationNote`. Never selects `expectedAnswerEnc`.
3. In `server/services/photos.ts`: `listOwnReportPhotos(userId, reportId)`, owner-only, metadata only, **no draft requirement** (the existing `listPhotos` is draft-only and stays unchanged).

**Check:** tests (mocked prisma) show: list is filtered by reporter and uses the minimal select; detail is filtered by reporter and returns not-found for other users; detail never selects `expectedAnswerEnc`, `bytes`, or other users' rows; `listOwnReportPhotos` works for a submitted report and rejects other users. `typecheck`, `lint`, `test` pass.

### 10b.2 List page and nav
1. `app/(app)/(shell)/reports/page.tsx` with `connection()` inside `Suspense` and `auth.protect()`, as the matches page does.
2. `components/reports/my-reports-list.tsx` (server-rendered list and tabs).
3. Enable "My reports" in `lib/nav.ts`.

**Check:** the list shows the owner's drafts and submitted reports; tabs filter; another user sees none of them; the nav item is active; `typecheck`, `lint`, `build` pass.

### 10b.3 Detail page
1. `app/(app)/(shell)/reports/[id]/page.tsx` (inside `Suspense`, `connection()` first, `notFound()` on `NotFound`).
2. `components/reports/my-report-detail.tsx` with the layout above. Photos use `next/image` with `unoptimized`, as the wizard does.

**Check:** owner sees all their fields and photos; another user and a signed-out visitor get not-found; a found report shows prompts and never answers; `typecheck`, `lint`, `build` pass.

### 10b.4 Wiring and final pass
1. Dashboard "View report" links now resolve to this page; no dashboard change needed beyond verifying the link.
2. Run `typecheck`, `lint`, `format:check`, `test`, `build`.
3. Update `context/progress-tracker.md` honestly, listing what was not verified in a browser.

## Acceptance criteria
- [ ] `/reports` lists only the signed-in owner's reports, with tabs, drafts and submitted reports, and an empty state.
- [ ] `/reports/[id]` shows all the owner's fields and photos for their own report; everyone else gets not-found.
- [ ] Found detail shows question prompts only; no expected answer, `bytes`, or other user's data is selected (tested).
- [ ] List queries use a minimal select with no private fields (tested).
- [ ] "My reports" is enabled in the nav; "View report" on the dashboard resolves.
- [ ] No edit or cancel control on submitted reports.
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build` pass; tracker updated.

## Out of scope
Editing or cancelling a submitted report, pagination, search or filters beyond type, showing finder answers, matches on the detail page beyond a link, notifications, help desks.

## Assumptions (confirm or change)
- The list and detail are proposed (no Figma frame); both are built from existing components.
- Owners see all their own private fields on the detail page, because they entered them.
- Found detail shows the owner's questions as prompts only. Showing the owner's own expected answers would be a product decision; it is left out.
- The list is capped at 50 reports with no pagination.
- Submitted reports cannot be edited or cancelled; this follows specs 04 and 05.

## Report format when done
1. What changed (files, routes, tests).
2. What was assumed and not verified in a browser.
3. Output of `typecheck`, `lint`, `format:check`, `test`, `build`.
4. Anything to add to Decisions or Open questions.
