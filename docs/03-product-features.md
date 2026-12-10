# 03: Product features

## Personas

- **Priya, eng lead.** 12 PR reviews pending, a Slack DM backlog, 3 meeting invites that clash. She wants to clear them from her phone before stand-up.
- **Marco, startup founder.** Investor emails, a customer Slack Connect channel, Notion comments. He wants nothing dropped.

## Core loop

```
Connect apps → Events stream in → AI extracts action items → OpenUI renders a card per item
      ↑                                                                         ↓
   Learn preferences  ←  Done / Snooze / Dismiss  ←  User acts in place (Composio executes)
```

## Feature list

### MVP (hackathon, by Dec 20)

| # | Feature | Notes |
|---|---|---|
| F1 | **Sign-in** (email magic link or Google) | One user = one Composio `user_id` |
| F2 | **Connections page** | Connect/disconnect Gmail, GitHub, Google Calendar through a Composio Connect Link. Status badges. |
| F3 | **Sync and extraction** | Pull recent items (last 7 days) on connect plus a "Refresh" button. An LLM classifies each item into `ActionItem {type, priority, due, source, summary}` (validated with Zod). |
| F4 | **Action inbox feed** | Grouped by Today / This week / Later and filterable by app (TanStack Query + TanStack Table/Virtual). |
| F5 | **Generative action cards (OpenUI)** | For each item, the LLM streams OpenUI Lang, built from the Actionbox component library, and the card renders as it streams. |
| F6 | **Act in place** | Card buttons → `onAction` → server action → Composio tool execution → optimistic update → item marked done |
| F7 | **Snooze / Dismiss / Done** | Swipe on mobile, `e` / `s` / `#` on desktop |
| F8 | **"Ask Actionbox"** bar | A natural-language query ("what's blocking the release?") that answers with an **OpenUI screen**, not text. This is the burn-the-chat showcase. |
| F9 | **PWA** | Installable, app manifest, offline shell, cached last feed |
| F10 | **Demo mode** | Seeded fake data so judges and voters can try it without OAuth |

### Stretch (if time allows)

- Slack integration (mentions and DMs → reply card)
- Real-time Composio **triggers** (webhook → new card appears live)
- Web Push notifications for high-priority items
- AI draft replies with tone options (concise, friendly, decline)
- Daily digest screen ("Morning brief" as a full OpenUI dashboard)

### Post-hackathon roadmap

- Linear, Notion, Jira, Outlook, Teams
- Rules engine ("auto-snooze newsletters", "always surface PRs from team X")
- Delegation to teammates and shared team queues
- Preference learning (rank by what you usually act on)
- Native wrappers (Capacitor) and widgets
- Billing (Stripe), plans and quotas

## Action-card catalogue (OpenUI component library)

Each card type is a set of custom OpenUI components with Zod-typed props. The LLM composes them per item.

| Card | Source | Components | Actions (→ Composio tool) |
|---|---|---|---|
| **Reply needed** | Gmail | `EmailThreadPreview`, `DraftEditor`, `ToneChips` | Send reply (`GMAIL_REPLY_TO_THREAD`), Archive, Snooze |
| **Review requested** | GitHub | `PRSummary` (title, +/−, checks), `FileList`, `ReviewBox` | Approve / Request changes / Comment (`GITHUB_CREATE_A_REVIEW…`) |
| **Issue assigned** | GitHub | `IssueCard`, `LabelPicker`, `AssigneePicker` | Comment, Close, Reassign |
| **Meeting invite** | Calendar | `EventCard`, `ConflictTimeline`, `SlotPicker` | Accept / Decline / Propose time |
| **Conflict detected** | Calendar | `ConflictTimeline`, `SlotPicker` | Move event, Decline one |
| **Follow-up due** | Gmail | `ThreadPreview`, `NudgeTemplate` | Send nudge, Mark done |
| **Mention** (stretch) | Slack | `MessageContext`, `QuickReplies` | Reply in thread, React |

Shared primitives: `Stack`, `Badge`, `PriorityPill`, `SourceIcon`, `ActionBar`, `Button`, `Input`, `Select`, `Metric`.
Tool slugs above are illustrative. Confirm the exact names in the Composio toolkit catalogue.

## Key screens

1. **Onboarding:** "Connect your first app", with 3 big app tiles.
2. **Inbox:** a feed of cards, an app filter, and a count per bucket (mobile: a swipe stack; desktop: a list plus a detail pane).
3. **Card detail:** the full OpenUI interface for one item.
4. **Ask bar results:** a full-screen OpenUI answer (tables, charts, card groups).
5. **Connections & settings.**

## UX principles

- **Every answer is a screen.** No free-text AI responses anywhere.
- **One tap to resolve** the common case. Confirm destructive or outbound actions ("Send to 3 recipients?").
- **Stream visibly.** Skeleton, then progressive card, so it feels fast even when the LLM is slow.
- **Keyboard and swipe parity.**
- **Trust:** always show the source app and a "view original" link. Never send anything without an explicit click.
