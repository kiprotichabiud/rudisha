# Rudisha product overview

## What it is

Rudisha is a lost-and-found web app for a Nairobi pilot. It helps the person who lost something connect with the person who found it and return it in person.

**Tagline:** Lost it. Found it. Handed back.

## Who uses it

- **Owner:** the person who lost the item.
- **Finder:** the person who found the item.

Both are regular signed-in users. Someone can be an owner in one case and a finder in another.

## Main journey

1. The user signs in.
2. The owner posts a lost-item report, or the finder posts a found-item report with private questions.
3. Rudisha checks for likely matches and suggests them to the owner.
4. The owner answers the finder's questions. The finder reviews the answers; there are at most three attempts.
5. The owner shows a one-time code when they meet. The finder enters it to confirm the handover.
6. The reports close and both people may leave feedback.

## What pages should help people do

- Create and manage lost or found reports.
- See possible matches without exposing private details.
- Verify ownership and arrange a safe handover.
- Understand what happens next at each step.

The first public pages are the landing page and FAQ. App pages follow the same calm, clear style.

## Privacy basics

Public report cards show only a generic title, category, area, and day. Descriptions, exact locations, identifying details, photos, and verification information stay private until the owner or a verified match party is allowed to see them.

Never promise that a match is certain. A match is only a suggestion.

## Pilot and scope

Pilot areas: Westlands, CBD, Kilimani, Kasarani, Karen, Eastleigh, Ngong Rd, and South B.

The product is for Nairobi and web browsers. Payments, rewards, delivery, native mobile apps, help desks, partner roles, and staff roles are out of scope.
# Project overview

## What Rudisha is
"Rudisha" means "return" in Kiswahili. It is a lost-and-found web app for Nairobi (pilot). People report lost or found items, the system suggests matches every hour, the owner proves ownership, and the item is handed back in person, sealed by a one-time code.

Tagline: **Lost it. Found it. Handed back.**

## Who uses it
- **Owner:** lost something and wants it back.
- **Finder:** found something and wants to return it.
- Both are ordinary signed-in users. One person can be an owner on one case and a finder on another. There is no staff, partner or help-desk role.

## Pilot areas
Westlands, CBD, Kilimani, Kasarani, Karen, Eastleigh, Ngong Rd, South B. Free to use.

## The six-step flow
Every case moves through six stages. The dashboard shows "STAGE n / 6".

| # | Stage | Who acts | What happens | Figma frame |
|---|---|---|---|---|
| 1 | Report lost | Owner | Lost report created (4-step form) | 06 · Report lost |
| 2 | Report found | Finder | Found report plus 2–3 private questions | 07 · Report found |
| 3 | Potential match | System | Hourly job suggests a match with a score out of 100 | 08 · Potential match |
| 4 | Ownership verification | Owner answers, finder reviews | Max 3 attempts | 09 · Verify ownership |
| 5 | Handover | Owner and finder | Owner shows a one-time code, finder enters it | 10 · Handover |
| 6 | Closure | Both | Reports close; optional feedback | 11 · Closure |

Around the flow: Landing (01), Join: create account (02), verify email (03), onboarding (04), Dashboard (05), FAQ (12).

## Product rules (these override Figma where they differ)
1. **Private by default.** A public listing shows only category, area, day and a generic title. Photos, colour, lock screen, marks, exact place and contact stay hidden until ownership is verified.
2. **Match score is out of 100,** made of three parts shown in Figma: Location (max 30), Text similarity (max 40), Attributes (max 30). Matches are suggestions, never guarantees. The owner sees a label such as "Very likely".
3. **Verification:** the finder sets 2–3 private questions (a third is optional). The owner answers. **The finder reviews the answers.** Max 3 attempts per match.
4. **Handover:** no help desks or staff. The owner sees a 6-digit code, the finder enters it, and that seals the handover. Owner and finder agree where to meet through in-app messages. Safety tips are shown.
5. **Closure:** both reports close, a timeline and time-to-return are shown, and each person can rate the handover (Smooth / Okay / Could be better).
6. **Accounts:** Clerk handles sign-up, email verification (6-digit code), sign-in and sessions.

## Features
- Public site: landing page, FAQ, safety page, browse found items (public fields only).
- Join: create account, verify email, onboarding (lost or found, areas you move around).
- Dashboard: match alert, your cases with stage progress, activity feed.
- Reports: lost and found wizards (Item → Where & when → Private details or questions → Review), draft autosave, live preview card.
- Matching: hourly job, match comparison screen with score breakdown.
- Verification, handover, closure, notifications, in-app messages.

## Scope
**In:** everything above for the eight pilot areas.
**Out:** help desks, partner or staff roles, payments or rewards, delivery, areas outside Nairobi, native apps.

## Success criteria
1. A new user can sign up, verify email and finish onboarding.
2. A user can file a lost or found report and see it on the dashboard.
3. The hourly job suggests a match without duplicates and the owner is told.
4. An owner can pass verification within three attempts and the finder can review it.
5. A handover can be sealed with the code, closing both reports.
6. No private field leaks from any public or unverified query.
7. Every screen matches its Figma frame at desktop and mobile width.