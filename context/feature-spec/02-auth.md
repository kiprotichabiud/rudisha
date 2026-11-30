# 02 · Authentication: sign up, verify email, sign in

**Status:** Approved (build now)
**Phase:** 2 · Auth and onboarding
**Figma frames:** `02 · Join, Create account` (`4:15`), `03 · Join, Verify email` (`4:85`). **Sign-in has no Figma frame** (see 2.5).
**Depends on:** spec 00 (setup) and spec 01 (public site) done and verified

## Goal
A person can create an account with email and password or Google, verify their email with a six-digit code, sign in, sign out, and reach a protected page. Protected routes are blocked for signed-out visitors. No database is involved yet.

## Read first
`AGENTS.md` and the files it lists, in order. Open each Figma frame with `get_design_context` before building it.

## Before you start (the human does these)
In the Clerk dashboard (development instance):
1. Enable **email address** for sign-up and sign-in, with **Verify at sign-up: email verification code**.
2. Enable **password** sign-up and sign-in.
3. Enable the **Google** social connection (development instances can use Clerk's shared credentials).
4. Name: turn on first and last name (optional is fine). Do **not** enable phone number (see Assumptions).
5. Keys are already in `.env.local` from spec 00.

If any of this is not enabled, stop and report; do not work around it.

## Rules for this spec
- Build the UI from Figma using Clerk's **current custom-flow hooks** from `@clerk/nextjs` (`useSignUp`, `useSignIn`). Read Clerk's docs for "custom flow: email/password", "email code verification" and "OAuth/social" first, and follow the current API exactly.
- Do **not** use Clerk Elements (deprecated) or `@clerk/nextjs/legacy`.
- Do **not** write any password, session or cookie handling yourself.
- Sign-up flows need Clerk's bot-protection element (`<div id="clerk-captcha" />`) on the page.
- Heading font: use the `font-display` token. Figma's auth frames render headings in "Braah One" while logo and code digits use Bricolage Grotesque. This is an open decision; do not hardcode either, and report what you see.
- No help-desk wording anywhere.

## Work units
Do them in order. After each unit run its check, **stop and report**, and wait before starting the next.

### 2.1 Route protection and auth plumbing
1. Add to `.env.example` (names only, empty values for keys): `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`, and fallback redirect URLs. Set the same in `.env.local`.
2. Create `lib/auth-routes.ts` exporting: `SIGN_IN_PATH='/sign-in'`, `SIGN_UP_PATH='/sign-up'`, `VERIFY_PATH='/sign-up/verify'`, `AFTER_SIGN_IN_PATH='/dashboard'`, `AFTER_SIGN_UP_PATH='/dashboard'` (becomes `/onboarding` when that screen is built).
3. In `proxy.ts`, use `createRouteMatcher` with an explicit **public allow-list**: `/`, `/faq`, `/safety`, `/browse`, `/privacy`, `/sign-in(.*)`, `/sign-up(.*)`, `/sso-callback(.*)`. Everything else is protected: signed-out visitors go to `/sign-in` and return to where they were after signing in. Keep the matcher config from Clerk's current quickstart.
4. Signed-in users who open `/sign-in` or `/sign-up` are redirected to `AFTER_SIGN_IN_PATH`.
5. Create a placeholder protected page `app/(app)/dashboard/page.tsx`: heading "Dashboard", the signed-in user's first name, and Clerk's `UserButton` (it provides sign out). Mark it clearly as a placeholder in a code comment. The real dashboard is a later spec.
6. `PublicNav` (from spec 01): when signed in, replace "Sign in" and "Get started" with a compact primary "Dashboard" button and the `UserButton`. Read the session on the server.

**Check:** signed out → `/dashboard` redirects to `/sign-in` (404 is fine until 2.5); public pages stay open; `typecheck`, `lint`, `build` pass.

### 2.2 Shared auth UI
1. Add shadcn `input` and `label` with the CLI (never edit `components/ui/*`).
2. Build in `components/auth/` and `components/brand/`:
   - `AuthSplitLayout` (Figma `4:15`): left form side and right green story side, each half of the width at 1440 (720px). Left padding 96px horizontal, 56px vertical; logo at top, form block (528px wide) centred vertically, footer link at the bottom. Story side: green, 64px padding, mono label "(01) WHY JOIN", heading "Every lost thing has a way home." (72px, "way home." in mint), three "recent returns" cards, mono footer "SAMPLE DATA · HANDED BACK THIS WEEK". Below 1024px hide the story side and show the form full width.
   - Recent returns copy (replaces Figma's help-desk wording): "Blue Jansport backpack" / "Handed back in CBD · 2 h ago", "Student ID card" / "Handed back in Kilimani · yesterday", "House keys, red tag" / "Handed back in Westlands · Sat". Each has the green check tile and a RETURNED chip. Static sample data.
   - `Field`: label (DM Sans SemiBold 14) above a white input with 1px `border` colour, 16px radius, 18px horizontal and 16px vertical padding. Shows an inline error line below in `text-destructive`.
   - `OneTimeCodeInput`: six boxes 76×92, white, 1px border, 20px radius, display-font digit 44px; the active box has a 3px orange border. Supports typing, auto-advance, backspace, paste of the full code, `inputMode="numeric"`, `autocomplete="one-time-code"`, and an accessible label. Accepts `error` state.
   - `StepBars`: three 56×6 bars, orange when reached, line colour otherwise.
3. Reuse `AppButton`, `Pill`, `Chip`, `Logo` from spec 01.

**Check:** a temporary page renders all pieces beside Figma screenshots; delete it afterwards; `typecheck`, `lint`, `build` pass.

### 2.3 Sign-up page (Figma `4:15`)
Route `/sign-up`.
1. Pill "STEP 1 OF 3 · CREATE ACCOUNT". Heading "Create your account." ("account." rust, 54px). Lead "Two minutes. One verified email. Then you can report, match and collect."
2. Fields: **Full name**, **Email**, **Password** (placeholders: "Amina Wanjiru", "amina.w@example.com"). **Do not build the Phone (optional) field** (see Assumptions). Full name goes to Clerk as first and last name: split on the first space; a single word becomes the first name only.
3. Primary full-width button "Create account  →". Below it an "OR" divider (mono, line either side) and a ghost full-width button "Continue with Google".
4. Footer line: "Already have an account?" and a rust "Sign in" link to `/sign-in`.
5. Submit creates the sign-up with Clerk, sends the email verification code, then goes to `VERIFY_PATH`. Disable the button and show a loading state while pending.
6. Google: start Clerk's OAuth flow from the ghost button; handle the callback route (`/sso-callback`). New Google users skip email verification (Clerk handles it) and go to `AFTER_SIGN_UP_PATH`.
7. Errors from Clerk (email taken, weak password, invalid email) show as inline messages under the right field, or as a rose box above the button for general errors. Never swallow an error silently.

**Check:** with a `+alias` email, the form creates a pending sign-up and moves to verify; invalid input shows readable errors; Google starts and returns to the app; the page matches Figma at 1440px; `typecheck`, `lint`, `build` pass.

### 2.4 Verify email page (Figma `4:85`)
Route `/sign-up/verify` (if Clerk's sign-up state does not survive navigation between routes, use one route with two steps and report it).
1. Top bar: logo left, "Need help?  support@rudisha.app" right (muted; the address is a `mailto:` link).
2. Centred body: `StepBars` (two orange, one line), Pill "STEP 2 OF 3 · VERIFY EMAIL", heading "Check your inbox." ("inbox." rust, 76px), text "We sent a 6-digit code to {email}." and "It expires in 10 minutes." (19px, muted, centred), `OneTimeCodeInput`, dark button "Verify and continue  →", then a row with mono "RESEND CODE IN 0:42"-style countdown and a rust "Wrong email? Edit" link.
3. Verify the code with Clerk. On success finalise the session and go to `AFTER_SIGN_UP_PATH`. Wrong or expired code: error state on the boxes plus a message ("That code isn't right. Check it and try again." and, for expired, offer to resend). Do not clear the boxes on a wrong code without telling the user.
4. Resend sends a new code and restarts a countdown; the button is disabled while counting. Use Clerk's minimum wait (the prebuilt flow uses 30 seconds; check the docs) and show that real value.
5. "Wrong email? Edit" returns to `/sign-up` with the name and email kept.
6. If someone opens this page with no pending sign-up, redirect to `/sign-up`.

**Check:** full path works end to end: sign up → code email arrives → verify → lands on `/dashboard` signed in; wrong code shows an error; resend works; matches Figma at 1440px; `typecheck`, `lint`, `build` pass.

### 2.5 Sign-in page (no Figma frame)
Route `/sign-in`. Reuse `AuthSplitLayout` and the sign-up styling. **Proposed copy (confirm or replace):** Pill "SIGN IN", heading "Welcome back." ("back." rust), lead "Sign in to see your cases and matches.", fields **Email** and **Password**, primary button "Sign in  →", "OR" divider, ghost "Continue with Google", footer "New to Rudisha?" with a rust "Create an account" link.
1. Sign in with Clerk's password flow. Handle the statuses Clerk can return (for example a second factor or client trust step) as the docs describe; if a status is not supported yet, show a clear message and report it.
2. Errors: use one generic message for bad credentials ("We couldn't sign you in with those details.") so the form never reveals whether an email exists.
3. On success go to the page the user was heading to, otherwise `AFTER_SIGN_IN_PATH`.
4. A "Forgot password?" link opens `/forgot-password`. Use Clerk's email-code reset flow and a generic initial confirmation that does not disclose whether an account exists.

**Check:** sign in works with the account from 2.4; wrong password shows the generic message; signed-in visit to `/sign-in` redirects to `/dashboard`; Google sign-in works; `typecheck`, `lint`, `build` pass.

### 2.6 Final pass
1. Test the full matrix below, at 1440, 1024, 768 and 390px.
2. Keyboard: tab order, focus ring visible, form submits with Enter, code boxes usable by keyboard and screen reader labels.
3. Remove all temporary pages. Run `typecheck`, `lint`, `format:check`, `build`.
4. Update `context/progress-tracker.md` honestly.

**Manual test matrix:** sign up (email); wrong code; expired or resent code; "Wrong email? Edit"; sign up with Google; sign out via `UserButton`; sign in (email); wrong password; Google sign-in; signed-out visit to `/dashboard`; signed-in visit to `/sign-up`; email already used; weak password.

## Acceptance criteria
- [ ] Sign up, verify, sign in, sign out and Google sign-in all work end to end.
- [ ] `/sign-up` and `/sign-up/verify` match Figma frames `4:15` and `4:85` at 1440px (differences listed in the report).
- [ ] `/sign-in` is built from the same system and its copy is marked as proposed.
- [ ] Only the explicit public routes are open; everything else redirects to `/sign-in`.
- [ ] No custom password, session or cookie code; no Clerk Elements; no legacy imports.
- [ ] All Clerk errors are shown to the user in plain language; sign-in does not reveal whether an email exists.
- [ ] No "help desk" wording; no phone field.
- [ ] Layout holds at 390px with no horizontal scroll; focus visible; code input usable by keyboard.
- [ ] `typecheck`, `lint`, `format:check`, `build` pass; no secrets committed.
- [ ] Progress tracker updated.

## Out of scope
Onboarding screen (`04`, needs the database), user sync to a `User` table, MFA enrollment, account settings, email template design, rate-limit tuning beyond Clerk defaults, tests (no runner chosen). User-requested password recovery and consent are included in this implementation.

## Assumptions (confirm or change)
- **Phone (optional):** Figma shows it, but its purpose and storage are undecided and the design says phone numbers are never shared. It is not built. Say if you want it and where it should be stored.
- Single "Full name" is split into first and last name for Clerk.
- Verification code lifetime "10 minutes" and the resend countdown come from Figma and Clerk's limits; the real values are Clerk's.
- Sign-in copy, the generic error message and the signed-in nav state are proposals (no Figma).
- After sign-up the user goes to `/dashboard` (placeholder) because onboarding does not exist yet.
- Below 1024px the story side is hidden (no Figma mobile design).
- Support email `support@rudisha.app` comes from Figma frame 03.
- User-requested sign-in and password-recovery screens reuse the auth split layout and auth visual system because neither has a Figma frame. Their copy and exact layouts remain proposals.
- The required sign-up consent checkbox links to `/terms` and `/privacy` and sets Clerk's `legalAccepted` value. Those routes currently contain clearly marked product summaries only; they are not final legal policies.

## Report format when done (after each unit, and at the end)
1. What you changed (files, packages).
2. What you assumed or could not verify.
3. Output of `typecheck`, `lint`, `format:check`, `build`.
4. How it compares with Figma and any differences (include the display font you observed).
5. Anything to add to Decisions or Open questions in `progress-tracker.md`.
