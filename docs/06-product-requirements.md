# 06: Product requirements (PRD)

**Product:** Actionbox · **Version:** 1.0 (hackathon MVP) · **Updated:** 2026-12-10

## 1. Goal
Let a knowledge worker see every pending action from their connected apps in one place, and **resolve each one from an interface generated for it**, without opening the source app or reading a wall of AI text.

### Success criteria
| Metric | Target |
|---|---|
| Connecting the first app → first rendered card | < 30 s |
| Card streaming starts / full card / cached card | < 1.5 s / < 6 s / < 200 ms |
| Distinct card types | ≥ 5 (target 6) |
| Apps with act-in-place | ≥ 2 (target 3) |
| PWA installable (Lighthouse) | ✅ |
| Demo mode works without login | ✅ |

**Non-goals for v1:** a full email or Slack client, team features, billing, native apps, autonomous actions without a click.

## 2. Priorities
**P0** = MVP must-have · **P1** = MVP if time allows · **P2** = post-hackathon.

## 3. Functional requirements and acceptance criteria

### FR-1 Auth (P0)
- Sign in with Google or an email magic link. AC: lands on `/inbox`, or on `/onboarding` if the user has no connections. The session lasts 30 days. Sign-out clears the TanStack cache.
- **Demo mode** (P0): `/demo` sets a cookie. Seeded items are used, actions are simulated (they succeed after 600 ms), and nothing calls Composio. A banner reads "Demo: actions are simulated".

### FR-2 Connections (P0)
- Connect or disconnect Gmail, GitHub and Google Calendar on `/connections` and `/onboarding`.
- AC: Connect redirects to the Composio hosted auth page and returns to `/connections?connected=<toolkit>`. The badge shows `Connecting` (initiated), `Connected` (active) or `Needs attention` (failed/expired). The first sync starts once the connection is active.
- AC: Disconnect deletes that source's open items and stops its triggers.
- Slack (P1).

### FR-3 Sync and extraction (P0)
- On connect and on Refresh, fetch the last 7 days:
  - **Gmail:** unread or important inbox threads where the last message is not from the user.
  - **GitHub:** open PRs requesting the user's review, and open issues assigned to them.
  - **Calendar:** events in the next 14 days with RSVP `needsAction`, plus overlapping accepted events (conflicts).
- An LLM classifies each event into an `ActionItem` or `null`. Newsletters and FYIs are dropped.
- AC: no duplicates (unique on `user_id + source + external_id`). A changed item bumps `version`. Items already resolved at the source auto-close on the next sync.
- Live triggers deliver new events within about 2 minutes without a refresh (P1).

### FR-4 Inbox feed (P0)
- Buckets: **Now** (urgent, or due ≤ 24 h), **Today**, **This week**, **Later**, each with a count. Filter by source.
- Row: real app logo, title, one-line summary, priority pill, due time or age.
- Selecting a row opens its card: a right-hand pane on desktop, a bottom sheet on mobile.
- AC: the feed renders instantly from the persisted cache, then revalidates.

### FR-5 Generative action cards (P0)
- The card is OpenUI Lang streamed from the LLM, using only the Actionbox library (doc 08).
- Every card has context, a primary action, secondary actions, Snooze, Dismiss and "Open in {app}".
- It is cached per `(item_id, version)`. If generation errors or takes more than 12 s, a **template card** renders instead.
- AC: unknown actions are ignored and logged. Every ID in an action is re-checked on the server.

### FR-6 Act in place (P0)
| Item | Actions |
|---|---|
| Reply needed (Gmail) | Edit the AI draft, pick a tone (concise / friendly / decline), **Send reply** (same thread), Archive |
| Review requested (GitHub) | **Approve**, Request changes (comment required), Comment |
| Issue assigned (GitHub) | **Comment**, Close |
| Meeting invite (Calendar) | **Accept**, Decline, Maybe |
| Conflict (Calendar) | **Move** to a free slot, Decline one |
| Follow-up (Gmail) | **Send nudge**, Mark done |
- AC: outbound actions show an inline confirm unless that is turned off in settings. The UI updates optimistically, and on failure it rolls back with a toast and Retry. Every execution is logged.

### FR-7 Snooze, dismiss, done (P0)
Snooze presets are 1 h, 6 pm, tomorrow 9 am, next Monday 9 am, or custom. A snoozed item reappears when the time passes. Dismiss is stored as a negative signal. There is an Undo toast for 5 s.

### FR-8 Ask bar (P0, showcase)
Opened with `/` or a tap. The answer is **always an OpenUI screen** (tables, metrics, card groups), never prose. Items in the answer can be acted on like cards. It uses **read-only** tools. Suggested prompts: "What's urgent today?", "Which PRs block others?", "Plan my afternoon", "Who am I waiting on?"

### FR-9 PWA (P0)
Installable (manifest, icons, service worker). Offline, the shell and the last feed stay viewable, and actions are disabled with an "Offline" chip. Web Push for urgent items and an offline action queue are P1.

### FR-10 Settings (P1)
Default snooze, skip-confirm, theme (system / light / dark), delete all my data.

## 4. Non-functional
| Area | Requirement |
|---|---|
| Performance | Inbox TTI < 2 s on a mid-range phone. The OpenUI renderer is lazy-loaded. Inbox route JS < 200 KB gzip. |
| Reliability | Idempotency key per action click. Webhook responds 2xx < 3 s and does the work async. |
| Security | Secrets server-only. Allow-listed actions. Zod at every boundary. Untrusted content is fenced in prompts. |
| Privacy | Store summaries and IDs, not full bodies. Delete-all works. |
| Accessibility | Keyboard-complete, visible focus (2px), 4.5:1 text contrast, `prefers-reduced-motion`, swipe actions duplicated as buttons. |

## 5. Shortcuts and gestures
Desktop: `j`/`k` move, `Enter` opens, `e` runs the primary action, `s` snoozes, `#` dismisses, `r` refreshes, `/` opens Ask, `?` shows help. Mobile: swipe right = done or the primary action (when safe), swipe left = snooze, pull to refresh.
