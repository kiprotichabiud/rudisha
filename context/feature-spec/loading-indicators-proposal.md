# Loading indicators (proposal)

**Status:** Approved and implemented 2026-12-05.
**Scope:** Shared visual feedback for blocking route loads and user-initiated asynchronous work.

## Goal

Show a clear, accessible loading indicator whenever a user must wait for a route or an action to finish. Use Rudisha's existing orange primary token for the spinner.

## Proposed behavior

1. Add one reusable app-level `LoadingSpinner` component. Use `text-primary` or `border-primary`, never a hard-coded color or raw Tailwind palette.
2. Include a short accessible status label, defaulting to “Loading”. The indicator must respect reduced-motion preferences while still communicating the busy state.
3. Replace blank or text-only blocking fallbacks in onboarding, dashboard, matches, and the auth loading boundaries with the shared indicator.
4. Show the indicator beside the existing pending text for onboarding saves, match claim/dismiss actions, and photo uploads. Keep each action's current text, disabled state, errors, and behavior.
5. Do not add indicators to background work that does not block the user's current action, and do not change route or data behavior.

## Out of scope

- New loading behavior for screens or actions not listed above.
- Skeleton layouts, progress percentages, new dependencies, API or database changes.
- Changes to Clerk-owned components or `components/ui/*`.

## Acceptance checks

- Every listed blocking fallback and pending action renders the shared orange indicator.
- The status is announced accessibly; reduced-motion preference is respected.
- Existing loading, error, navigation, and submit behavior stays intact.
- Typecheck, lint, format check, tests, and production build pass.

## Approved decisions

- The integration scope is limited to the listed onboarding, dashboard, matches, auth, and photo-upload states.
- The existing `primary` design token is the intended orange.
- Inline pending actions retain their current copy and show the spinner alongside it.

## Implementation record

- Installed shadcn's `Spinner` with `npm.cmd exec shadcn -- add spinner` outside the sandbox after the sandbox could not reach the component registry.
- Added an app-level wrapper using the existing `primary` token and `motion-reduce:animate-none`.
- Wired route fallbacks in onboarding, dashboard, matches, sign-up, email verification, sign-in and password recovery; also wired the verification form's empty loading state.
- Added inline indicators to onboarding saves, match claim/dismiss actions and photo upload progress.
- `typecheck`, `lint`, `format:check`, all 179 tests and production `build` pass. Tests and build were rerun outside the sandbox after sandbox access/build-lock issues.
