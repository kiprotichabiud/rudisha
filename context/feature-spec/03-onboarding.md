# 03 · Onboarding: "What brings you here today?"

**Status:** Approved (build now)
**Phase:** 2 · Auth and onboarding
**Figma frame:** `04 · Onboarding, What brings you here` (find it by name in the file; open it with `get_design_context`. I do not have its node ID).
**Depends on:** spec 00 (setup), spec 01 (public site) and spec 02 (auth) done and verified

## Goal
Right after sign-up, a person sees one screen that asks what brought them to Rudisha (lost something, or found something) and which Nairobi areas they move around most. Their choices are saved, and they continue into the app. They can skip. This is step 3 of 3 of the sign-up journey.

## Read first
`AGENTS.md` and the files it lists, in order. Open the Figma frame with `get_design_context` before building it. Reuse what spec 01 and spec 02 built; do not rebuild it.

## Rules for this spec
- Heading font: use the `font-display` token. Do not hardcode a font. Report which font Figma shows for this frame (the open decision from spec 02 still applies).
- Reuse `Logo`, `Pill`, `Chip`, `AppButton`, `StepBars` and the spec 02 styling. Never edit `components/ui/*`.
- No help-desk wording anywhere.
- No custom session or cookie code. Use Clerk server helpers only.
- Do not add database tables in this spec (see Assumptions on storage).
- The page is for signed-in users only. It is protected by the spec 02 route rules (it is not on the public allow-list).

## Content (from the Figma screenshot)
- Top bar: `Logo` left; right side `Pill` "STEP 3 OF 3 · YOUR SETUP".
- Heading: "What brings you here today?" ("here today?" in rust). Centred.
- Two large choice cards side by side:
  - **Lost** card, soft peach background. Mono label "01 · LOST". Heading "I lost something". Text "Tell us what went missing and where. We will watch for it every hour." Round dark button with an arrow.
  - **Found** card, dark green background, light text. Mono label "02 · FOUND". Heading "I found something". Text "Post it safely. Private details stay hidden until the owner proves it is theirs." Round mint button with an arrow.
- Area picker under the cards: mono label "WHICH AREAS DO YOU MOVE AROUND MOST? WE WILL ALERT YOU SOONER." then chips: Westlands, CBD, Kilimani, Kasarani, Karen, Eastleigh, Ngong Rd, South B. Selected chips are orange with white text; unselected are white with a thin border. The Figma sample shows Westlands and CBD selected; the real default is **nothing selected**.
- Bottom buttons, centred: dark primary "Go to my dashboard  →" and a ghost "Skip for now".

## Work units
Do them in order. After each unit run its check, **stop and report**, and wait before starting the next.

### 3.1 Routes and saving choices
1. In `lib/auth-routes.ts` set `AFTER_SIGN_UP_PATH='/onboarding'` (it was `/dashboard`, as spec 02 noted). Keep `AFTER_SIGN_IN_PATH='/dashboard'`.
2. Add `ONBOARDING_PATH='/onboarding'` and `AFTER_ONBOARDING_PATH='/dashboard'` to the same file. Add `REPORT_LOST_PATH='/report/lost'` and `REPORT_FOUND_PATH='/report/found'` as constants only. Those pages do not exist yet.
3. Create `lib/areas.ts` exporting the fixed list of eight areas as `{ id, label }` (ids are lowercase slugs, e.g. `westlands`, `ngong-rd`, `south-b`). This is the single source of truth.
4. Create a server action `app/(app)/onboarding/actions.ts` with `completeOnboarding({ areas, intent })`:
   - Requires a signed-in user (`auth()`); otherwise throw.
   - Validates `areas` against `lib/areas.ts` (drop unknown ids, remove duplicates). `intent` is `'lost' | 'found' | 'dashboard' | 'skip'`.
   - Saves to the Clerk user's `publicMetadata` as `{ onboardingComplete: true, areas: [...] }` using Clerk's current backend client. Read Clerk's docs for updating user metadata first and follow the current API.
   - Returns the path to go to next (see 3.3).
5. Add the `/onboarding` route inside the protected group: `app/(app)/onboarding/page.tsx` as a server component that reads the user and redirects to `AFTER_ONBOARDING_PATH` if `onboardingComplete` is already true.

**Check:** signed out → `/onboarding` redirects to `/sign-in`; a brand-new sign-up now lands on `/onboarding` (a plain placeholder is fine at this unit); `typecheck`, `lint`, `build` pass.

### 3.2 UI pieces
Build in `components/onboarding/`:
- `ChoiceCard`: props for variant (`lost` | `found`), label, heading, text, and an `onSelect` handler. The whole card is one button (not a div with a click handler). Visible focus ring; hover lifts slightly (respect `prefers-reduced-motion`). The arrow button is decorative inside it.
- `AreaChip`: a toggle button using `aria-pressed`. Selected and unselected styles as above. Min touch height 44px.
- `AreaPicker`: a `role="group"` with `aria-labelledby` pointing at the mono label. Holds the selected ids in state and calls `onChange`. Chips wrap on small screens.

**Check:** a temporary page renders all pieces beside the Figma screenshot; delete it afterwards; `typecheck`, `lint`, `build` pass.

### 3.3 The onboarding page (Figma "What brings you here today?")
Route `/onboarding`.
1. Build the layout from Figma: top bar, heading, two cards, area picker, bottom buttons. Background is the app cream.
2. Behaviour:
   - Clicking a **card** saves the selected areas and marks onboarding complete, then goes to `REPORT_LOST_PATH` or `REPORT_FOUND_PATH`. **Those pages do not exist yet**, so for now go to `AFTER_ONBOARDING_PATH` instead and leave a short code comment with a TODO naming the constants. Report this.
   - "Go to my dashboard" saves the selected areas (may be none) and goes to `AFTER_ONBOARDING_PATH`.
   - "Skip for now" saves `onboardingComplete: true` with no areas and goes to `AFTER_ONBOARDING_PATH`. It does not ask for confirmation.
3. While a save is pending, disable all cards and buttons and show a loading state on the one pressed. If the save fails, show a rose error box above the bottom buttons with a plain-language message ("We couldn't save that. Try again.") and keep the user's selection. Never swallow an error.
4. No area is required. Selecting areas is optional.
5. Responsive: at 1024px and above, cards sit side by side. Below 768px, cards stack with the Lost card first. Chips wrap. No horizontal scroll at 390px. The top-bar pill may shorten to "STEP 3 OF 3" on narrow screens.

**Check:** sign up with a new `+alias` email → lands on `/onboarding`; pick two areas and press "Go to my dashboard" → lands on `/dashboard`; reload `/onboarding` → redirects to `/dashboard`; "Skip for now" works on a second new account; matches Figma at 1440px; `typecheck`, `lint`, `build` pass.

### 3.4 Dashboard placeholder and final pass
1. On the placeholder `/dashboard` page from spec 02, show the saved areas as small chips under the greeting (placeholder only; mark it in a code comment). Show nothing if there are none.
2. Existing users who signed up before this spec have no `onboardingComplete` flag. In the protected `(app)` layout, if the flag is missing, redirect to `/onboarding` once. Do not loop: `/onboarding` itself must be excluded from that check. Report how you did it.
3. Test the matrix below at 1440, 1024, 768 and 390px.
4. Keyboard: tab order is heading → cards → chips → buttons; focus ring visible; chips toggle with Space and Enter; cards activate with Enter.
5. Remove all temporary pages. Run `typecheck`, `lint`, `format:check`, `build`.
6. Update `context/progress-tracker.md` honestly.

**Manual test matrix:** new sign-up lands on onboarding; choose Lost card with areas; choose Found card with no areas; dashboard button with areas; skip; reload after finishing; signed-out visit to `/onboarding`; existing account without the flag; save failure (simulate by going offline); keyboard only; screen reader names on cards and chips.

## Acceptance criteria
- [ ] A new sign-up lands on `/onboarding`, and finishing or skipping it leads to `/dashboard`.
- [ ] Page matches the Figma frame at 1440px (differences listed in the report).
- [ ] Areas come from one list in `lib/areas.ts`; nothing is selected by default.
- [ ] Choices persist in Clerk metadata and survive sign-out and sign-in.
- [ ] Finished users never see onboarding again; unfinished users are sent there once without a redirect loop.
- [ ] Errors are shown in plain language; the user's selection is kept on failure.
- [ ] No help-desk wording; no new database tables; no custom session or cookie code.
- [ ] Layout holds at 390px with no horizontal scroll; focus visible; chips and cards usable by keyboard.
- [ ] `typecheck`, `lint`, `format:check`, `build` pass; no secrets committed.
- [ ] Progress tracker updated.

## Out of scope
The lost and found report forms (`/report/lost`, `/report/found`), alert delivery ("we will watch for it every hour"), matching, a `User` database table and syncing from Clerk, editing areas later in settings, an area search or map, adding more areas, analytics.

## Assumptions (confirm or change)
- **Storage:** spec 02 said onboarding "needs the database", but no database exists yet. This spec stores `onboardingComplete` and `areas` in Clerk `publicMetadata` so the screen works now. When the `User` table is built, a later spec moves areas there and syncs. If the database is already set up, say so and I will rewrite 3.1 to save there instead.
- Card destinations are placeholders until the report forms exist; both go to the dashboard for now.
- The eight areas are exactly the Figma chips. Nothing is preselected (Figma's orange chips are sample state).
- Copy under the cards and the area label come from the Figma frame as shown, including "We will watch for it every hour". That promise is not built yet; say if you want the wording softened until alerts exist.
- "Skip for now" counts as finishing onboarding, so the screen does not come back.
- Narrow-screen layout is my proposal (no Figma mobile design): cards stack, chips wrap.

## Report format when done (after each unit, and at the end)
1. What you changed (files, packages).
2. What you assumed or could not verify.
3. Output of `typecheck`, `lint`, `format:check`, `build`.
4. How it compares with Figma and any differences (include the display font you observed).
5. Anything to add to Decisions or Open questions in `progress-tracker.md`.