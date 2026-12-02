# 06 · Dashboard and app shell

**Status:** Approved (build now)
**Phase:** 3 and 4 · App shell and dashboard
**Figma frame:** `05 · Dashboard` (`5:26`). App nav `5:27`, body `5:47`, greeting row `5:48`, match alert `5:59`, cases `5:70`, activity `5:149`.
**Depends on:** specs 04 and 04b (verified) and 05 (report found) done, so lost and found reports and drafts exist to show

## Goal
A signed-in user lands on a real dashboard that matches Figma: the signed-in app navigation, a greeting with quick actions, their cases with stage progress, and an activity feed. It shows only real data. Matching, match alerts and notification counts do not exist yet, so those parts are built but stay hidden until a later spec feeds them.

## Read first
`AGENTS.md` and the files it lists, in order. Open Figma frame `5:26` with `get_design_context` and a screenshot before building. Figma's code output uses placeholder help-desk wording; follow this spec's copy.

## Before you start
1. Report what exists: the placeholder `/dashboard` and its layout, the route groups (public, app, wizard), the Clerk-to-`User` helper, `Report` fields, how the report wizard top bar is mounted, and whether `?filed=lost|found` toasts are already handled.
2. Confirm specs 04b and 05 are signed off in the tracker. If not, stop and report.

## Product rules for this spec
- The dashboard shows **only the signed-in user's own reports** and drafts. Owner-shaped data only.
- The dashboard never loads photos, descriptions or any private field. Thumbnails are category initials, as in Figma.
- A case's **stage** (1 to 6) is derived from report and match status, never stored.
- No help-desk, partner or staff wording or UI. Figma's "Help desks" nav link, "Nearest help desk" card and the help-desk activity row are not built.
- Do not create a `Match` or `Notification` table in this spec.

## What is built from real data, and what stays hidden
| Part | Source now | Behaviour |
|---|---|---|
| Greeting, date pill, quick actions | user, clock | Always shown |
| Your cases list and tabs | the user's reports and drafts | Shown; drafts included |
| Activity feed | derived from report timestamps | Shown with report events only |
| Match alert (ink card) | none until matching exists | Component built; renders nothing when there is no alert |
| "N NEW MATCHES" pill | none until notifications exist | Component built; hidden when the count is 0 |

## Stage, chip and action mapping
Pure function in `lib/dashboard/case-status.ts`. Stage names: 1 LOST REPORT, 2 FOUND REPORT, 3 POTENTIAL MATCH, 4 VERIFICATION, 5 HANDOVER, 6 CLOSED.

| Report state | Stage | Chip | Button |
|---|---|---|---|
| Draft (any type) | none (no bars) | `DRAFT` (sand) | Ghost "Continue" → `/reports/[id]/edit` |
| Lost, open, no match | 1 · LOST REPORT | `WATCHING` (sand) | Ghost "View report" |
| Found, open, no match | 2 · FOUND REPORT | `LISTED` (sand) | Ghost "View report" |
| Match suggested | 3 · POTENTIAL MATCH | `SUGGESTED` (peach on rust) | Dark "Review match  →" |
| Verifying | 4 · VERIFICATION | `VERIFYING` (peach on rust) | Dark "Continue  →" (finder: "Review answers  →") |
| Handover | 5 · HANDOVER | `HANDOVER` (ink on white) | Dark "Show code  →" (finder: "Enter code  →") |
| Closed | 6 · CLOSED | `RETURNED` (mint on green) | Ghost "View summary" |
| Cancelled or expired | hidden from the list | | |

"View report" and the match, handover and summary buttons point to routes that do not exist yet (`/reports/[id]`, `/matches/[id]…`). Render them as links; until those pages exist they may 404. Report this in the summary. Only draft and open states can occur at this point.

## Work units
Do them in order. After each unit run its check, **stop and report**, and wait before starting the next.

### 6.1 Plan and inspect (read-only)
Report the findings from "Before you start" and list exactly which files you will create or change. Change nothing.

**Check:** the list matches this spec; nothing was changed.

### 6.2 Pure logic and tests
In `lib/dashboard/`, with table-driven Vitest tests:
1. `greeting(now, firstName)`: "Good morning" 05:00–11:59, "Good afternoon" 12:00–16:59, "Good evening" 17:00–04:59, using `Africa/Nairobi`. With no name, return the greeting without a name.
2. `caseStatus(report, match?)`: the table above (stage number and name, chip, variant, button label, link).
3. `thumbnail(category)`: first two letters of the category name (for example "Ph", "Sc", "Ke") and a background colour. Colours come from a fixed map by category slug (peach, sand, mint, rose, with a default); the same category always gets the same colour. (Figma shows peach, sand and mint; the map is a proposal.)
4. `activityFromReports(reports, now)`: events "You filed a lost report: {title}." and "You posted a found item: {title}." from `submittedAt`; newest first; at most 6; each has a time label ("HH:MM" today, "YESTERDAY", otherwise "SAT 14 NOV") and `isNew` true when it happened in the last 24 hours.
5. `sortCases(cases)`: drafts first, then by action urgency (match suggested, verifying, handover), then open, then closed; newest first inside each group.
6. `tabCounts(cases)` for All, Lost, Found.

**Check:** `npm run test` passes with tests for every rule above, including edge cases (no name, midnight, draft without title or area, 7 events, a case with no category); `typecheck`, `lint`, `build` pass.

### 6.3 Dashboard data service
`server/services/dashboard.ts` with `getDashboardData(userId)` returning `{ cases, tabCounts, activity, alert: null, unreadMatches: 0 }`. Define the `DashboardAlert` type now (match id, owner or finder view, score, item title, area name, found date) so the later matching spec can fill it.
1. One query for the user's reports with a **minimal `select`**: id, type, status, title, occurredOn, submittedAt, createdAt, updatedAt, area name, category name and slug. No photos, no description, no private columns.
2. A draft with missing fields is returned with safe fallbacks ("Untitled draft", "NO AREA YET").
3. Cancelled and expired reports are excluded. Limit to 20 cases; note in the report how "view all" will be handled later.
4. Never returns another user's data. Tests (mock the database client): the query is filtered by `reporterId`; the `select` contains no private fields or photo relations; a user with no reports gets empty results.

**Check:** `npm run test`, `typecheck`, `lint`, `build` pass.

### 6.4 App shell and navigation (Figma `5:27`)
1. `app/(app)/layout.tsx` renders `AppNav` for signed-in pages. Replace the spec 02 placeholder. **Wizard routes (`/reports/new/*`, `/reports/[id]/edit`) must keep their own top bar and must not show `AppNav`**; use route groups so there is never a double navigation.
2. `AppNav`: padding 28px × 80px, `Logo` left; centre pill (white at 60%, 1px border, 6px padding) with links **Dashboard** (active = sand), **My reports**, **Matches**; right side the optional "N NEW MATCHES" pill (mono, with orange dot; hidden at 0) and a 44px avatar (green circle, mint initial in the display font).
3. **Help desks link: not built.**
4. Link config in `lib/nav.ts` with an `enabled` flag per item. `My reports` (`/reports`) and `Matches` (`/matches`) have no pages yet: render them muted, not focusable as links, with `aria-disabled="true"` and a "Coming soon" tooltip, until their spec sets `enabled: true`.
5. Avatar opens a shadcn `dropdown-menu` showing the user's email and a "Sign out" item (Clerk sign-out). Add the shadcn component with the CLI only.
6. Below 1024px the centre links collapse into a `Sheet` menu (no Figma design; same pattern as the public nav).

**Check:** nav matches Figma at 1440px; wizard pages show no app nav; sign out works; disabled items are announced as disabled; `typecheck`, `lint`, `test`, `build` pass.

### 6.5 Greeting row and quick actions (Figma `5:48`)
1. Pill with date and time in Nairobi, mono, like "TUE 17 NOV · 15:10". A small client component refreshes it each minute.
2. Heading "Good afternoon, {FirstName}." with the name and full stop in rust, 68px, `font-display` (Figma uses "Braah One" here; do not hardcode a font, report what you see).
3. Quick actions: Primary "Report lost  →" → `/reports/new/lost`; Ghost "Post a found item" → `/reports/new/found`.
4. Layout: heading left, actions right, aligned at the bottom; stacked on narrow screens.

**Check:** matches Figma at 1440px; both links open the right wizard; `typecheck`, `lint`, `test`, `build` pass.

### 6.6 Your cases (Figma `5:70`)
1. Header: "Your cases" (34px, display) and tabs on the right: **All n**, **Lost n**, **Found n** (white pill track, ink active). Tabs are links using the URL parameter `?tab=lost|found` (none = all). Counts always cover everything.
2. `CaseCard` (white, 1px border, 28px radius, 22px padding, 22px gap): 92px rounded thumbnail with initials (display font 34px); middle: chip `LOST` or `FOUND` and the title (display semibold 24px), mono line "{AREA} · {DAY MON}" uppercase, `StageProgress` (six 6px bars, filled ones orange, others line colour, with the mono label "STAGE n / 6 · NAME"); right (190px): status chip and the button from the mapping table.
3. `StageProgress` goes in `components/brand/` (it is in `ui-context.md`).
4. Draft cards (proposed): same card, thumbnail shows initials or "—", chip `DRAFT`, no bars, mono line "SAVED {time}", Ghost "Continue". A user who chose "Save & exit" must be able to find their draft here.
5. **Empty state** (proposed, no Figma): white card, heading "No cases yet", text "Lost something or found something? Start a report and we will watch for matches every hour.", with the same two buttons as the quick actions.
6. Cards stack their right side under the middle on narrow screens (thumbnail 64px).

**Check:** with test data (a draft, an open lost report, an open found report) the list, tabs and counts are right; compare each card with Figma; empty state shows with no reports; `typecheck`, `lint`, `test`, `build` pass.

### 6.7 Activity and match alert (Figma `5:149`, `5:59`)
1. **Activity card** (white, 32px radius, 28px padding, 380px wide on desktop): heading "Activity" (display 28px); rows with a 10px dot (orange when `isNew`, otherwise line colour), mono time (rust when new, muted otherwise) and 15px text. Rows come from `activityFromReports`. **Figma's help-desk row and the "Nearest help desk" card are not built.** Empty state: "Nothing yet. Your activity will show up here."
2. **Match alert** (`MatchAlert`, ink card, 36px radius, 32px padding, 92px score ring): ring with the percentage in the display font; mono orange "ACTION NEEDED · {HH:MM}"; heading "A possible match for your {item title}" (display 36px, white); body "Found {DAY MON} near {AREA}. Compare the details, then tell us if it's yours." (replaces Figma's help-desk sentence); Primary "Review match  →". Reuse or create `MatchScoreRing` (ui-context). The component takes a `DashboardAlert` and renders nothing when given `null`.
3. A temporary development fixture page (deleted at the end) renders the alert and a full set of case states beside the Figma screenshot so they can be checked even though no real data produces them.

**Check:** activity matches Figma styling; alert fixture matches Figma `5:59`; with real data (no alert) nothing renders in its place and layout has no gap; `typecheck`, `lint`, `test`, `build` pass.

### 6.8 Toasts, responsive, accessibility, sign-off
1. On `/dashboard?filed=lost` or `?filed=found`, show the toast (lost: "Lost report filed. We will watch for matches every hour."; found: "Found report published. Thank you. We will tell you when an owner shows up.") once, then remove the parameter. Do not rebuild it if already done; verify it.
2. Test at 1440, 1024, 768 and 390px: no horizontal scroll; the columns stack (cases then activity); the nav collapses.
3. Keyboard: tabs, cards, buttons, dropdown and sheet are operable; focus visible; disabled nav items announced; each case card's buttons have distinct accessible names (for example "View report: Grey wool scarf").
4. Dates and times use `Africa/Nairobi`.
5. Remove the fixture page and any temporary code. Run `typecheck`, `lint`, `format:check`, `test`, `build`.
6. Update `context/progress-tracker.md`.

**Manual test matrix:** new user with no reports; file a lost report and land on the dashboard with the toast; same for found; save a draft with Save & exit and find it on the dashboard; continue the draft; submit it and see it change to WATCHING or LISTED; tabs and counts; two users cannot see each other's cases; sign out from the avatar menu; disabled nav items; wizard pages show no app nav; phone width; keyboard only.

## Acceptance criteria
- [ ] The dashboard matches Figma frame `5:26` at 1440px, apart from the listed help-desk removals and copy changes.
- [ ] The app shell and `AppNav` replace the placeholder, wizard routes show no app nav, "Help desks" is not shown, unbuilt links are visibly disabled.
- [ ] Cases come only from the signed-in user's reports and drafts, with a minimal `select` and no private or photo data (tested).
- [ ] Stage, chip and button logic is a tested pure function covering every status in the mapping table.
- [ ] Drafts appear in the list and can be continued.
- [ ] Activity shows real report events only; the help-desk row and card are absent.
- [ ] The match alert and "N NEW MATCHES" pill exist but render nothing without data.
- [ ] Greeting and times use Nairobi time; empty state works.
- [ ] No `Match` or `Notification` tables were added; no hardcoded hex or raw palette classes; no edits in `components/ui/*`; no help-desk wording.
- [ ] Layout holds at 390px; keyboard and screen reader checks pass.
- [ ] `typecheck`, `lint` (zero warnings), `format:check`, `test`, `build` pass; tracker updated.

## Out of scope
Matching, match review and claim pages, verification, handover and closure screens, the My reports and Matches pages, a notifications table and unread counts, real match alerts, cancelling or deleting drafts, pagination, live updates, photos in thumbnails.

## Assumptions (confirm or change)
- Drafts are listed on the dashboard (not in Figma) so Save & exit has somewhere to return to.
- Found open reports use the chip `LISTED`; lost open reports use `WATCHING` as in Figma.
- Thumbnail colour is a fixed map by category, a proposal based on three Figma examples.
- Activity is derived from report timestamps; "new" means the last 24 hours.
- My reports and Matches are shown as disabled until their pages exist.
- The avatar menu is a custom dropdown with only "Sign out" (Figma shows a plain avatar).
- Tabs are URL-based links.
- Replacement copy for the match alert body is mine and needs approval.

## Report format when done (after each unit, and at the end)
1. What you changed (files, packages).
2. What you assumed or could not verify, and every proposed (non-Figma) element.
3. Output of `typecheck`, `lint`, `format:check`, `test`, `build`.
4. How it compares with Figma and any differences (include the display font you observed).
5. Anything to add to Decisions or Open questions in `progress-tracker.md`.