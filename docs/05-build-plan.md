# 05: Build plan (Dec 10 → Dec 20, 2026)

> **Status 2026-12-10:** planning and design (design system, landing page, dashboard) are done. Coding has not started, so the schedule below shifts about one day. The task-level breakdown with acceptance checks is in [10-task-backlog.md](10-task-backlog.md), which is now the source of truth for execution. **After Dec 20**, the AWS Amplify Your Ideas phase runs until Jan 15 (see `11-aws-amplify-hackathon.md` §6).

Submissions close **Sat Dec 20, 11:59 PM PT**. Plan to submit on **Dec 19** with a day of buffer. Remember that the early **$100 credits go to the first 150 accepted builds**, so an early working submission (editable until Dec 20) is worth it.

## Day-by-day

| Day | Date | Goal | Done when |
|---|---|---|---|
| 1 | Dec 10 | **Spikes.** `npx @openuidev/cli@latest create` (Next.js), get a gateway key, render a custom component, test `onAction`. Composio: connect Gmail and execute one read tool. | A custom OpenUI component renders, a button click reaches our handler, and one Gmail thread is fetched through Composio. |
| 2 | Dec 11 | Scaffold the real app: Next.js + Tailwind + TanStack Query + Zod + Drizzle/Postgres + auth. Connections page (Gmail, GitHub, Calendar). | Login works and 3 apps can connect, with status stored in the DB. |
| 3 | Dec 12 | Sync pipeline: toolkit adapters → `RawEvent` → LLM classify → `ActionItem` in the DB. | The "Refresh" button fills `action_items` from all 3 apps. |
| 4 | Dec 13 | Inbox feed UI (buckets, filters, virtual list) plus the first OpenUI library components (`PRSummary`, `EmailThreadPreview`, `ActionBar`). | The feed shows real items. One card type renders through OpenUI with streaming. |
| 5 | Dec 14 | Act in place: the `CardAction` union → `/api/actions` → Composio execute, plus optimistic updates. Reply and Approve PR work end to end. | A reply email is sent and a PR approved from Actionbox. |
| 6 | Dec 15 | Remaining cards: meeting invite (RSVP), calendar conflict (slot picker), follow-up, issue. Card cache and template fallback. | All 6 card types work. Reopening a card is instant. |
| 7 | Dec 16 | **Ask bar** (OpenUI full-screen answers). Snooze, dismiss, keyboard shortcuts, swipe. | "What's blocking me today?" returns a rendered screen. |
| 8 | Dec 17 | **PWA** (manifest, icons, Serwist, persisted cache), **demo mode** (seeded data), deploy to Vercel. | Installable on a phone. The demo link works without OAuth. |
| 9 | Dec 18 | **Polish:** empty states, loading skeletons, animations, dark mode, mobile QA, error toasts. Stretch: Slack or triggers. | Feels like a product. No broken states in the demo path. |
| 10 | Dec 19 | **Video and submission:** record the ~60 s demo, write the README, submit, publish the X/LinkedIn post tagging @openuidev. | Submission accepted and the post is live. |
| — | Dec 20 | Buffer. Fix anything reviewers flag. Push for votes. | |

**Cut order if behind:** triggers → Slack → Web Push → Ask bar charts → calendar conflict card → TanStack Virtual (a plain list is fine).
**Never cut:** OpenUI cards, act-in-place for at least 2 apps, the PWA install, the video.

## Demo video script (~60 s)

| Time | Shot |
|---|---|
| 0–6 s | "My work is in 8 apps. AI chat gives me a wall of text." Flash a ChatGPT text answer and it **burns** away. |
| 6–15 s | The Actionbox inbox on a phone: cards from Gmail, GitHub and Calendar stream in. |
| 15–30 s | Tap a PR card: diff stats and checks, then **Approve**. Done. Tap an email: AI draft with tone chips, then **Send**. |
| 30–42 s | Meeting conflict: a timeline with two overlapping events, then pick a new slot. Both calendars update. |
| 42–52 s | Ask bar: "What's blocking the release?" returns a generated screen (table plus action cards). |
| 52–60 s | Install as an app, show the empty inbox ("Inbox zero, everywhere"), logo, "Built with OpenUI + Composio". |

## Submission checklist

- [ ] Build name: **Actionbox**
- [ ] One-liner: *"Every to-do from every app, as a live interface you can act on, no chat required."*
- [ ] Track: **Application**
- [ ] Public GitHub repo with README (setup, env vars, architecture diagram, screenshots)
- [ ] Demo video, about 1 min (YouTube or Loom)
- [ ] Live link plus demo mode (optional but helps votes)
- [ ] Public X **and** LinkedIn post tagging **@openuidev / OpenUI** with the build link (mandatory, must be live)
- [ ] Teammates named in the description and tagged in the post (if any)
- [ ] Claim Nebius credits (optional) and the OpenUI free key

## Definition of done (hackathon)

1. A user can connect at least 2 apps, see real action items, and resolve them in place with OpenUI-rendered cards.
2. At least 5 distinct card types.
3. The Ask bar returns generated UI, never plain text.
4. Installable PWA on mobile and desktop.
5. Demo mode works with no login.
