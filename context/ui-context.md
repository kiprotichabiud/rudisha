# UI context

**Figma file key:** `8ueRjBo91DNH09yODKgpHN` (page "Screens"). Figma is the source of truth for layout, spacing and screen structure. Where Figma still shows something the product rules removed, see "Known mismatches" below and follow the rules.

## Look
Light only for v1. Warm and calm: cream pages, white rounded cards, one orange accent, rust for emphasis, green for trust and success. Headings are big display type; the second line of a two-line heading is rust ("Lost it. Found it. **Handed back.**").

## Colour tokens
Defined as CSS variables in `globals.css`, mapped to Tailwind with `@theme inline`, and wired to shadcn's semantic variables so every shadcn component picks up the look. Never hardcode hex.

| Role | CSS variable | Value | Tailwind |
|---|---|---|---|
| Page background (cream) | `--background` | `#F4EEE4` | `bg-background` |
| Text (ink) | `--foreground` | `#141414` | `text-foreground` |
| Card | `--card` | `#FFFFFF` | `bg-card` |
| Primary action (orange) | `--primary` / `--primary-foreground` | `#FF6A3D` / `#141414` | `bg-primary` |
| Secondary, muted surface (sand) | `--secondary`, `--muted` | `#EAE1D2` | `bg-secondary` |
| Muted text | `--muted-foreground` | `#6B645A` | `text-muted-foreground` |
| Highlight (peach) | `--accent` | `#F8E3D8` | `bg-accent` |
| Border, input (line) | `--border`, `--input` | `#E2D9CA` | `border-border` |
| Focus ring | `--ring` | `#FF6A3D` | `ring-ring` |
| Error | `--destructive` | `#9B2C1F` | `text-destructive` |
| Soft surface (paper) | `--paper` | `#FBF8F2` | `bg-paper` |
| Emphasis (rust) | `--rust` | `#A8472A` | `text-rust` |
| Trust green | `--green` | `#174D3C` | `bg-green` |
| Deep green | `--deep` | `#0F3A2C` | `bg-deep` |
| Success surface (mint) | `--mint` | `#BDE5CC` | `bg-mint` |
| Soft error surface (rose) | `--rose` | `#F9D9D4` | `bg-rose` |

Success = mint surface, green text. Error = rose surface, destructive text. There is no warning colour in Figma; do not invent one.

## Typography
| Role | Font | Variable |
|---|---|---|
| Display headings | Bricolage Grotesque Bold, tracking about −3%, line height about 1 | `--font-display` |
| UI and body | DM Sans (Regular, Medium, SemiBold) | `--font-sans` |
| Labels, chips, step numbers | DM Mono, 11–12px, wide tracking, uppercase | `--font-mono` |

Load with `next/font/google`. Sizes: hero 96–108, page title 76, section title 40–48, body 17, lead 19 (line height 28, muted). The landing hero headline in Figma may use a different display font from the design language; use Bricolage Grotesque until confirmed.

## Shape and size (from Figma)
- Nav height 110; join/report top bar 92–103. Page gutters 80px at 1440 width.
- Inputs 55px high, about 18px radius. Cards 28px radius, large panels 36px. Pills, buttons, chips, tabs fully rounded.
- Button heights: Primary 53, Dark 53, Ghost 55; compact versions 45–47.
- Pill (eyebrow) 30px high. Chip 26px high. OTP digit box 76×92. Dashboard score ring 92px; match ring 112px.
- Form layouts: form column 744–760px, side column 456px, 80px between columns at 1440 width.
- Tokens `rounded-input` (18), `rounded-card` (28), `rounded-panel` (36) live in `globals.css`.

## Components (names match Figma)
shadcn/ui is the base. Rudisha styling goes in app-level wrappers, never in `components/ui/*`.

| Figma component | Build as |
|---|---|
| `Button/Primary`, `Button/Dark`, `Button/Ghost` | `AppButton` variants `primary`, `dark`, `ghost` (wraps shadcn Button). Forward actions end with a Lucide `ArrowRight`. |
| `Pill` (dot + mono label) | `Pill` |
| `Chip/…` (LOST, FOUND, SUGGESTED, WATCHING, HANDOVER, RETURNED, CLOSED, VERIFIED, REQUIRED, LOCKED, MATCH, CLOSE, …) | `Chip` (wraps shadcn Badge). Variants: neutral (sand), success (mint on green), highlight (peach on rust), dark (ink). |
| `Field/…` with `Input` | `Field` (label + shadcn Input) |
| Tabs (sand track, ink active) | shadcn Tabs |
| FAQ item (+ / – toggle, open = peach) | shadcn Accordion |
| Stepper (numbered dots, check when done) | `Stepper` |
| OTP boxes (6) | `OneTimeCodeInput` (entry) and `OneTimeCodeDisplay` (owner's handover code) |
| Match ring with % | `MatchScoreRing` |
| Stage bars (6 segments + "STAGE n / 6 · NAME") | `StageProgress` |
| Map block with radius options | `LocationPicker` (map provider undecided) |
| Phone mock | `PhoneMock` (landing page only) |
| App nav: Dashboard, My reports, Matches + avatar | `AppNav` (Clerk `UserButton` for the avatar menu) |

Icons: Lucide, stroke only; `h-4 w-4` inline, `h-5 w-5` in buttons.

## Screens in Figma
| Frame | Id | Proposed route | Notes |
|---|---|---|---|
| 01 · Landing | `3:2` | `/` | Hero with background layer, How it works (6 steps), Trust by design, closing CTA, footer. Nav: How it works, Browse found, FAQs, Safety; Sign in, Get started |
| 02 · Join, Create account | `4:15` | `/sign-up` | Split layout. Fields: full name, phone (optional), email, password; "OR" social button; "Why join" story side with sample recent returns |
| 03 · Join, Verify email | `4:85` | `/sign-up/verify` | Three-step bar, six code boxes, resend timer, "Wrong email? Edit" |
| 04 · Join, What brings you here | `4:117` | `/onboarding` | Two intent cards (lost, found) and area chips (8 areas, multi-select) |
| 05 · Dashboard | `5:26` | `/dashboard` | Greeting, quick actions, match alert, "Your cases" with tabs and stage bars, activity feed |
| 06 · Report lost, Where & when | `5:175` | `/reports/new/lost` | Step 2 of 4 (Item → Where & when → Private details → Review). Area, date, time window, specific place, map, certainty radius, live preview, tip |
| 07 · Report found, Private questions | `6:41` | `/reports/new/found` | Step 3 of 4 (Item → Where & when → Private questions → Review). 2–3 questions, item location option, public listing preview |
| 08 · Potential match | `6:163` | `/matches/[id]` | Lost vs found comparison, ring, breakdown Location /30, Text /40, Attributes /30, "Is this your phone?" actions |
| 09 · Verify ownership | `35:64` | `/matches/[id]/verify` | Added by us. Owner answers, attempts counter |
| 10 · Handover | `35:149` | `/matches/[id]/handover` | Added by us. One-time code and meeting steps (help-desk wording still to remove) |
| 11 · Closure | `35:225` | `/matches/[id]/closed` | Added by us. Timeline and feedback |
| 12 · FAQ | `34:54` | `/faq` | Added by us. Accordion with category tabs |

Routes are proposed; confirm in the setup spec for each feature. Always read the frame with `get_design_context` before building it.

## Design gaps (no Figma frame yet)
Report wizard steps 1 and 4 (lost) and 1, 2 and 4 (found) and lost step 3 (private details); finder's review-answers screen; matches list; My reports list; browse found; safety page; sign-in; notifications; empty, loading and error states; mobile layouts for every screen. Design these before building them, or ask which to build from the rules.

## Known mismatches (Figma vs product rules)
Follow the rules; build the layout from Figma. These Figma items are out of date and are tracked for clean-up in `progress-tracker.md`:
- Any "help desk" wording, nav link, card or option (dashboard, join story, found form, handover, closure, FAQ, landing trust row and step 5).
- "Who reviews the answers? Help desk staff" option on frame 07 (the finder always reviews).
- "Stored hashed" chips and "answers stored as hashes" copy (answers are encrypted).
- Landing toast "Reviewed 0.4 s after you tap" (review is manual by the finder).
- Frame 10 uses a help-desk card; the real design is "meet the finder" plus the code.

## Responsive and accessibility
- Mobile first in code. Main breakpoints 860 and 980 (nav links collapse below 980; two-column layouts collapse below 860).
- Visible focus ring, reduced-motion respected, muted text never lighter than on peach.
- Icon-only controls have accessible names.

## Copy
Plain, warm, short. Say what happens next and who is waiting on whom. Never promise a match. Never show private details before verification.