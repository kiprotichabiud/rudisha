# 01 · Public site: design system, navbar, footer, landing page, FAQ

**Status:** Approved (build now)
**Phase:** 1 · Design system and public site
**Figma frames:** `01 · Landing` (`3:2`), `12 · FAQ` (`34:54`). Nav `3:3`, Hero `3:22`, How it works `3:82`, Trust by design `3:133`, Closing CTA `3:179`, Footer `3:189`, Hero background `81:77`
**Depends on:** spec 00 (project setup) done and verified

## Goal
The public face of Rudisha matches Figma: shared tokens and fonts, a public navbar and footer, the landing page, and the FAQ page. No sign-in, database or private data is involved.

## Read first
`AGENTS.md` and the files it lists, in order. For every unit, open the matching Figma frame with `get_design_context` and take a screenshot to compare against. Do not build from memory.

## Before you start
Check that spec 00 is done: the app runs, `typecheck`, `lint`, `format:check` and `build` pass, shadcn is initialised, Clerk is wired. If not, stop and report. Do not start this spec on a broken base.

## Work units
Do them in order. After each unit, run its check, **stop and report**, and wait before starting the next.

### 1.1 Tokens and fonts
1. In `app/globals.css`, define the colour variables from `ui-context.md` (`--background`, `--foreground`, `--card`, `--primary`, `--secondary`, `--muted`, `--muted-foreground`, `--accent`, `--border`, `--input`, `--ring`, `--destructive`, `--paper`, `--rust`, `--green`, `--deep`, `--mint`, `--rose`) and map them with `@theme inline`. Re-point shadcn's semantic variables to these values. Light theme only; remove any dark-mode block.
2. Add radius tokens `rounded-input` (18px), `rounded-card` (28px), `rounded-panel` (36px).
3. Load Bricolage Grotesque (Bold), DM Sans (400, 500, 600), DM Mono (400, 500) and Tourney (Bold, for the landing hero tagline) with `next/font/google`. Expose `--font-display`, `--font-sans`, `--font-mono` and `--font-rudisha-tourney` on `<html>`; other display text uses `font-display`. Body uses DM Sans with `antialiased`.
4. Set page `<title>` to "Rudisha | Lost it. Found it. Handed back." and a short meta description.

**Check:** a temporary test page (delete it afterwards) shows each colour, each font and each radius; `typecheck`, `lint`, `build` pass.

### 1.2 Brand components and shadcn parts
1. Add shadcn components with the CLI: `button`, `badge`, `accordion`, `tabs`, `sheet`. Do not edit anything in `components/ui/`.
2. Build wrappers in `components/brand/`, named after the Figma components:
   - `AppButton`: variants `primary` (orange, ink text), `dark` (ink, white text), `ghost` (transparent, ink border); sizes default (53px high) and compact (45px). Wraps shadcn `Button`; supports `asChild` for links. Forward actions use a Lucide `ArrowRight`.
   - `Chip`: wraps shadcn `Badge`; DM Mono 11px, uppercase, tracking; variants `neutral`, `success`, `highlight`, `dark`.
   - `Pill`: eyebrow with an orange dot and mono label, 30px high.
   - `Logo`: orange rounded square with "R" plus the "Rudisha" wordmark (display font); links to `/`.
3. Match sizes and colours to Figma (`Button/Primary`, `Button/Dark`, `Button/Ghost`, `Pill`).

**Check:** a temporary page renders every variant next to the Figma screenshot; `typecheck`, `lint`, `build` pass.

### 1.3 Public layout: navbar and footer
1. `app/(public)/layout.tsx` wraps public pages with `PublicNav` and `PublicFooter` (in `components/public/`).
2. **PublicNav** (Figma `3:3`, 110px high, gutters 80px): `Logo` on the left; centre pill with links **How it works**, **Browse found**, **FAQs**, **Safety**; right side **Sign in** (`AppButton` ghost, compact) and **Get started** (`AppButton` primary, compact, arrow). The nav is not sticky.
   - Link targets: How it works → `/#how-it-works`; Browse found → `/browse`; FAQs → `/faq`; Safety → `/safety`; Sign in → `/sign-in`; Get started → `/sign-up`.
   - `/browse`, `/safety`, `/sign-in`, `/sign-up` are built in later specs. Links stay in place and may 404 for now.
   - Below 980px the centre links collapse into a shadcn `Sheet` menu opened by a menu button (Figma has no mobile design; keep it simple and accessible).
3. **PublicFooter** (Figma `3:189`, 108px high, ink background): `Logo` (light), centre mono text "NAIROBI PILOT · RUDISHA · 2026", right links **Privacy**, **Safety**, **Contact**. Privacy → `/privacy`, Safety → `/safety`, Contact → `mailto:` the value of `NEXT_PUBLIC_SUPPORT_EMAIL` (add the name to `.env.example` with an empty value; hide or disable the link if it is empty). Stack vertically on narrow screens.

**Check:** a placeholder page inside `(public)` shows nav and footer; matches the Figma screenshots at 1440px; the mobile menu opens and closes by keyboard and touch; `typecheck`, `lint`, `build` pass.

### 1.4 Landing page
Build `app/(public)/page.tsx` from `components/public/landing/*`, one component per section. Take all text from Figma (`get_design_context`), **except** the copy overrides below.

1. **Hero** (`3:22`): `HeroBackground`, a vector layer drawn in code (inline SVG or CSS) from Figma layer `81:77`: warm cream-to-peach gradient, orange sun and halo on the right, two layers of Nairobi skyline with a tower, and a cream gradient veil on the left so text stays readable. It sits behind the content. Then the copy block: Pill "NEW · MATCHING RUNS EVERY HOUR", headline "Lost it. / Found it. / Handed back." (third line rust), lead paragraph, buttons "I lost something" (primary, arrow) and "I found something" (ghost), and the trust row of three dotted items. Then `PhoneMock` with the match card (92% ring, "Samsung Galaxy A54", "Found in Westlands"), three step rows and the "Possible match found" notification.
2. **How it works** (`3:82`): Pill, heading "From lost to returned in six steps.", lead, and a six-step timeline (numbered dots, vertical line, mono label "STEP 01 · 07:10", step title, description). The last dot is green.
3. **Trust by design** (`3:133`, green background): mono label "(03) HOW VERIFICATION WORKS", heading, four numbered items, and `PhoneMock` showing the "Prove it's yours" screen with a toast.
4. **Closing CTA** (`3:179`): Pill, heading "Lost something today? Start here." (second line rust), buttons.
5. Footer comes from the layout.

**Copy overrides (Figma still has outdated help-desk wording; use these):**
- Hero trust row third item: "CODE-SEALED HANDOVERS" (Figma: "HELP DESK HANDOVERS").
- Step 5 description: "Meet the finder and share your one-time code. They enter it to confirm the handover."
- Trust item 03 title: "The finder reviews the answers".
- Trust toast: title "Answers sent", subtitle "Sent to the finder for review" (Figma: "Reviewed 0.4 s after you tap").

**Link targets:** "I lost something", "I found something", "Get started" and closing-CTA buttons all go to `/sign-up` for now (the report flow does not exist yet). "How it works" in the nav scrolls to the section with id `how-it-works`.

**Check:** side by side with the Figma screenshot at 1440px, sections match in order, spacing and type; text is readable over the hero background; layout holds at 1024, 768 and 390px with no horizontal scroll; `typecheck`, `lint`, `build` pass.

### 1.5 FAQ page
Build `app/(public)/faq/page.tsx` from Figma `34:54`, with a reusable `FaqSection` component in `components/public/faq/` so it can be placed elsewhere later.
1. Header: Pill labelled **"FAQ"** (Figma shows "12 · FAQ", which is a frame label, not copy). Title "Good questions. / Calm answers." (second line rust), lead "Everything about reporting, matching and handing things back, in plain words."
2. Tabs (shadcn Tabs, sand track, ink active): **All 8**, **Reporting**, **Matching**, **Privacy**, **Handover**. Filtering the list is client-side.
3. Accordion (shadcn Accordion): first item open by default; open item peach, closed items white with border; toggle is a 40px circle showing + or –. Only one item open at a time (assumption).
4. Side column: mono "(05) STILL STUCK?", heading "Can’t find it here? Ask a real person.", text "Our Nairobi team replies within a working day.", button "Contact support" (primary, arrow) using the same support-email rule as the footer.
5. Content lives in `lib/faq-content.ts` as typed data (question, answer, category). Use exactly this text:

| # | Category | Question | Answer |
|---|---|---|---|
| 1 | Reporting | Is Rudisha free to use? | Yes. Reporting something lost or found, getting match suggestions and handing an item back are all free during the Nairobi pilot. |
| 2 | Matching | How does Rudisha decide two reports match? | Every hour we compare reports on location, text and item details, then score each pair out of 100. Strong pairs are suggested to the owner as a possible match, never as a certainty. |
| 3 | Privacy | Will other people see my photos or private details? | No. A public listing shows only the category, area and day. Photos, colour, lock screen and marks stay hidden until ownership is verified. |
| 4 | Privacy | How do I prove an item is mine? | The finder sets two or three private questions only the owner can answer. You get three attempts per item, and the finder reviews your answers. Answers are stored encrypted. |
| 5 | Matching | What if my answers are rejected? | You will see the rejected status and can try again until your attempts run out. After that the case stays open for other possible owners. |
| 6 | Handover | How does the handover work? | After verification you agree on a public place to meet. The owner shows a one-time code, the finder enters it in the app, and that seals the handover so the right person walks away with the item. |
| 7 | Reporting | Which areas does Rudisha cover? | The Nairobi pilot covers Westlands, CBD, Kilimani, Kasarani, Karen, Eastleigh, Ngong Rd and South B. |
| 8 | Reporting | Do I need an account to report something I found? | Yes, a free account with a verified email, so every handover has a name and a trail behind it. It takes about two minutes. |

Figma's FAQ nav shows "Help desks" and question 6 as "Where do I collect my item?". Both are outdated. Use "FAQs" in the nav and the question above.

**Check:** matches the Figma screenshot at 1440px; keyboard can open and close every item and switch tabs; tabs filter correctly; `typecheck`, `lint`, `build` pass.

### 1.6 Responsive and accessibility pass
1. Check every public page at 1440, 1024, 768 and 390px. Fix overflow, overlap and unreadable text.
2. Keyboard: every link, button, tab and accordion item reachable and operable; focus ring visible (`ring-ring`).
3. Contrast: body and muted text readable on cream, peach, white and green surfaces. Respect `prefers-reduced-motion`.
4. One `<h1>` per page, sensible heading order, landmarks (`header`, `nav`, `main`, `footer`), alt or `aria-hidden` on decorative visuals (hero background, phone mocks).
5. Remove all temporary test pages. Run `typecheck`, `lint`, `format:check`, `build`. Run Lighthouse accessibility on `/` and `/faq` and report the scores.
6. Update `context/progress-tracker.md`.

## Acceptance criteria
- [ ] Tokens, fonts and radius scale defined once in `globals.css`; no hardcoded hex or raw palette classes in components.
- [ ] `components/ui/*` contains only CLI-generated shadcn files, unedited.
- [ ] `AppButton`, `Chip`, `Pill`, `Logo` exist in `components/brand/`.
- [ ] Navbar and footer render on public pages and match Figma; mobile menu works.
- [ ] Landing page has all five sections in Figma order with the copy overrides applied.
- [ ] `/faq` has header, tabs, accordion and side column; content comes from `lib/faq-content.ts`.
- [ ] No "help desk" wording anywhere in the built UI.
- [ ] No horizontal scroll at 390px; focus visible; Lighthouse accessibility has no serious issues.
- [ ] `typecheck`, `lint`, `format:check`, `build` pass.
- [ ] Progress tracker updated and honest.

## Out of scope
Sign-in and sign-up pages, Browse, Safety and Privacy pages, report flows, dashboard, any database or Clerk logic beyond what spec 00 installed, analytics, cookie banner, dark mode, translations, sticky nav, FAQ on the landing page.

## Assumptions (confirm or change)
- FAQ is a page at `/faq`; the landing page has no FAQ section because Figma has none. `FaqSection` is reusable if you want it on the landing page later.
- Nav is not sticky; mobile menu is a simple Sheet (no Figma design).
- All primary CTAs go to `/sign-up` until the report flow exists.
- Support email comes from `NEXT_PUBLIC_SUPPORT_EMAIL`; the real address is not known.
- "Our Nairobi team replies within a working day" is a promise written for the design, not a confirmed service level.
- Only one FAQ item open at a time.
- Replacement copy for the removed help-desk wording (listed in 1.4) is mine and needs approval.
- Pages `/browse`, `/safety`, `/privacy` do not exist yet, so those links 404.

## Report format when done (after each unit, and at the end)
1. What you changed (files, packages added).
2. What you assumed or could not verify.
3. Output of `typecheck`, `lint`, `format:check`, `build`.
4. Screenshots or a description of how it compares with Figma, and any differences.
5. Decisions or open questions to add to `progress-tracker.md`.
