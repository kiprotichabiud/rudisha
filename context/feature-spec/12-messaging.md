# Spec 12 · In-app messaging

**Status: draft — no implementation authorized until this spec is approved.**

## Goal

Let the owner and finder of a match arrange an in-person handover through private in-app messages. This follows the product rule in `context/project-overview.md` and enables the handover screen's currently disabled “Open chat” action.

## Source requirements already established

- Only the owner and finder are ordinary users in a match. There are no staff, partner, or help-desk participants.
- Owner and finder agree where to meet through in-app messages.
- Match authorization is checked in server services for every read and mutation.
- Messages must be rate limited.
- Never log message content or other sensitive data.
- A `MatchMessage` is named in the architecture's core-table inventory, but no model or message behavior is implemented yet.
- The handover screen enables “Open chat” only when `CHAT_ENABLED` is set by this feature.

## Not defined yet

This draft deliberately leaves the following decisions open; no product behavior should be inferred from the schema name or existing button:

1. **Eligibility:** can chat start at `SUGGESTED`, only after claim/verification, only during `HANDOVER`, and/or continue after closure? What happens when a match is dismissed, rejected, expired, or closed?
2. **Message content:** plain text only? Maximum length, empty/whitespace rules, links, emoji, and any attachment support?
3. **History and delivery:** ordering, pagination/history limit, refresh/polling versus realtime, and how a newly received message appears while the user is on another route?
4. **Read state and notifications:** whether to track read/unread, dashboard/nav counts, and which in-app notification(s) to create. Existing notification rules for `NEW_MATCH` do not define message notifications.
5. **Abuse controls:** rate-limit threshold and window; whether users can edit/delete messages, report/block a participant, or mute a conversation.
6. **Data handling:** message retention/deletion behavior when reports or accounts are removed, and whether any message content needs encryption at rest beyond database storage encryption.
7. **Screen design:** no messaging Figma frame exists. Confirm a proposed screen/layout based on the established UI tokens, or provide a design reference.

## Proposed unit boundaries (to finalize after decisions)

- **12.1 — Resolve behavior and approve screen proposal.** Settle the open decisions above and approve this spec. No feature code.
- **12.2 — Data and pure validation.** Only after approval: define the message persistence shape through a reviewed additive migration if needed, schemas, and tests.
- **12.3 — Authorized messaging services.** Only after the data unit passes: role-scoped history/send/read behavior, rate limits, and service tests.
- **12.4 — Messaging screen and actions.** Only after service behavior is defined: accessible responsive UI, authenticated actions, and error/loading states.
- **12.5 — Handover/dashboard wiring and final privacy pass.** Enable `CHAT_ENABLED`, connect entry points, inspect both parties' network responses, and run the approved checks.

## Security requirements

- Derive the user id from Clerk on the server; never trust a client-supplied user id or role.
- Every operation must verify the caller is an authorized match party and that the chosen eligibility rules allow the operation.
- A non-party must not learn whether a conversation exists; use the established not-found behavior where applicable.
- Do not include messages in public or unverified report responses.
- Never log message bodies, codes, tokens, or private report details.
- Rate limiting must be enforced server-side and resist concurrent submissions.

## Acceptance checks (to refine after open decisions are resolved)

- Only eligible owner/finder accounts can read or send messages; unrelated and signed-out users cannot.
- The approved validation and rate-limit rules hold for malformed and concurrent requests.
- Message content is absent from unrelated page props, dashboard activity, public APIs, and logs.
- Both parties can use the approved conversation UI at desktop and mobile widths, including keyboard operation.
- `typecheck`, `lint`, `format:check`, `test`, and `build` pass.

## Figma

No messaging frame is listed in `context/ui-context.md`. A screen proposal requires approval before implementation.
