# 02: Business model

## Problem

Knowledge workers spread their obligations across 6–10 tools. Action items hide inside email threads, Slack mentions, PR review requests, calendar invites, Linear assignments and Notion comments. Today people:
- check every app separately (context switching costs ~20–40% of focus time),
- copy things into a to-do app by hand (and the copies go stale), or
- ask an AI chatbot, get a **wall of text**, and still have to open each app to act.

**Insight:** people don't want a *summary* of their work. They want to **finish** it. The fastest path is a UI built for each item, right where they triage.

## Solution

**Actionbox** is a PWA "action inbox":
1. **Connect** apps in one click (Composio-managed OAuth).
2. **Extract** action items continuously (triggers and webhooks plus an LLM classifier).
3. **Render** each item as a generative interface (OpenUI): reply, approve, reschedule, assign, snooze.
4. **Execute** in place through Composio tools. You never open the source app.

Positioning line: *"Inbox zero for everything, without opening a single app."*

## Ideal customer profile (ICP)

| Segment | Why they pay | Priority |
|---|---|---|
| **Engineering leads / staff engineers** | Drowning in PR reviews, Slack pings, Linear tickets and meeting invites | Beachhead |
| Founders / operators at small startups | Every tool, no assistant | Beachhead |
| Agency & freelance PMs | Many client workspaces | Later |
| Teams (10–200) | Shared triage, delegation, SLA on requests | Expansion |

## Value proposition

- **Time:** 30–60 min a day saved on triage (hypothesis to validate).
- **Nothing dropped:** one place that shows every pending ask across apps.
- **Mobile-first action:** finish items from your phone in the elevator. Real buttons, not chat.

## Revenue model: freemium SaaS, per seat

| Plan | Price (hypothesis) | Includes |
|---|---|---|
| **Free** | $0 | 2 connected apps, 50 action items/month, daily sync |
| **Pro** | $12/user/mo ($120/yr) | Unlimited apps, real-time triggers, AI drafts, snooze rules, push notifications |
| **Team** | $20/user/mo | Shared queues, delegation ("assign to teammate"), admin, SSO later |
| **Enterprise** | Custom | Self-hosted LLM, audit log, data residency |

Possible add-on: usage-based **AI credits** for heavy drafting (pass through LLM cost plus margin).

### Unit economics (rough, per Pro user per month)

| Cost | Estimate |
|---|---|
| LLM (classify ~300 events + render ~150 cards, small or medium models) | $1.50–3.00 |
| Composio (tool calls, triggers; pricing to confirm) | $0.50–1.50 |
| Hosting, DB, push | ~$0.30 |
| **Total COGS** | **~$2.5–5** |
| **Gross margin at $12** | **~60–80%** |

Levers: cache rendered cards, use a cheap model for classification and a strong one only for rendering, and batch events.

## Go-to-market

1. **Hackathon launch** (Dec 2026): Hottest Build votes, the OpenUI showcase, and an X/LinkedIn thread as the first waitlist source.
2. **Product Hunt + Hacker News "Show HN"** in Jan 2027, with the demo video.
3. **Dev-community wedge:** a GitHub + Slack + Linear bundle for engineering teams, plus content on "PR review inbox".
4. **Product-led growth:** "Assigned to you via Actionbox" footer on delegated items, and team invites.
5. **Integrations marketplace pages** (SEO): "Gmail + Linear action inbox" and similar.

## Competitive landscape

| Product | What it does | Actionbox difference |
|---|---|---|
| Superhuman / Shortwave | AI email clients | Email only. Actionbox is cross-app. |
| Motion / Reclaim / Sunsama | Task and calendar planning | Manual task entry. No in-place action UI. |
| Slack AI / Gmail Gemini | In-app summaries | Siloed, and text answers |
| Todoist / Things + integrations | To-do lists | Static lines. You still jump to the source to act. |
| ChatGPT / Claude with connectors | Chat with your apps | **Wall of text.** You have to ask. Not proactive. |

**Moat over time:** a personal action-pattern model (what you approve or ignore), the breadth of the card-template library, and team workflows.

## Key metrics

- North star: **actions completed in Actionbox per weekly active user**.
- Activation: connect 2 or more apps and complete 1 action within 24 h.
- Retention: D7 / D30, with the morning-triage habit.
- Efficiency: median time from item creation to resolution.

## Risks (business)

| Risk | Mitigation |
|---|---|
| Google/Slack security review and data-access trust | Minimal scopes, no storage of raw bodies beyond what's needed, SOC2 roadmap, local-first option |
| Big platforms add similar features | Cross-app neutrality is the wedge. Move fast on niche bundles. |
| LLM cost creep | Tiered models, caching, per-plan quotas |
| Composio dependency | Abstract the integration layer behind an interface. Direct OAuth for the top 3 apps later. |
