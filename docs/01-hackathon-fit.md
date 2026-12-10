# 01: Hackathon fit analysis

## The event at a glance

| Item | Detail |
|---|---|
| Name | Burn The Chat: OpenUI Buildathon (by OpenUI / Thesys; Nebius is the credits partner) |
| Theme | "A buildathon for AI that answers with UI": *"Each answer is the right screen, not a chat with a few components dropped in."* |
| Hard requirement | **"OpenUI has to do real work in your build."** Any LLM and any backend are fine. AI coding tools and OSS are allowed. |
| Tracks | Renderer · **Application** · Wildcard (one track prize per build) |
| Extra prize | **Hottest Build**: most public upvotes in any track (stacks with a track prize) |
| Early prize | $100 OpenUI Cloud credits for the first 150 accepted builds |
| Team | Solo or team. The lead submits. 18+. Online. Free. |
| Timeline (PT) | Entries open Dec 8 · **Submissions close Dec 20, 11:59 PM** · Voting closes Dec 21 · Winners Dec 22 |
| Submission | Name, one-liner, track, repo link, **~1-min demo video** (YouTube/Loom). A live link is optional. **A public X/LinkedIn post tagging @openuidev is mandatory.** |
| Composio | Not a sponsor and not required. Allowed, because any backend and tools are fine. |

## Gap found in the original idea

The original stack (Next.js, TanStack, Zod, Tailwind, Composio, PWA) **does not include OpenUI**. Without it the build is **not eligible**. The fix fits the idea well:

> Actionbox's LLM doesn't return a list of to-dos as text. It returns **OpenUI Lang**, which renders each action item as a purpose-built interface: an email reply composer with tone options, a PR review card with diff stats and Approve or Request-changes buttons, a calendar conflict picker with time slots. Clicking executes the action through Composio.

Here OpenUI does the core work: it *is* the action UI. Zod also fits naturally, because OpenUI component props are Zod schemas (positional args follow Zod key order).

## Track choice: Application ("Slow Burn")

> "Build something useful that people come back to." It must solve a real problem, and users must tap or click, not just type.

| Criterion (1–5 each) | How Actionbox scores | Expected |
|---|---|---|
| **Usefulness** | Triage across apps is a daily pain for every knowledge worker. It's a clear "come back every morning" loop. | 4–5 |
| **Interface fit** | Each item type gets the *right screen*, generated per item. This is the theme in its purest form: "the answer is the interface". | 5 |
| **UX polish** | Depends on execution. A PWA, mobile swipe gestures, keyboard shortcuts and streaming cards all help. | 3–5 |

Why not the other tracks:
- **Renderer** needs a new renderer for an unsupported stack (Go, Unity…). That isn't what Actionbox is.
- **Wildcard** rewards weirdness and hardware demos. Actionbox is practical, not surprising.

**Hottest Build (upvotes):** the problem is relatable, so people can grasp it in one second ("all my to-dos from every app, as buttons"). A short, punchy video and an X thread can pull votes.

## Strengths

1. **Matches the theme head-on.** It shows exactly the contrast the organizers market: chat answers vs. working UI.
2. **Shows real value fast.** Connect Gmail, and 10 seconds later there's a live card you can act on.
3. **Varied UI.** Many different card types show off OpenUI's generative range better than a single dashboard would.
4. **Has a business story.** That helps with "people come back to" and makes a good post-hackathon story.

## Risks for judging

| Risk | Mitigation |
|---|---|
| Looks like "yet another AI inbox" (Superhuman AI, Shortwave, Motion…) | Lead with **cross-app** coverage and **generated, action-specific UI**, which those tools don't have. Show 3 different apps in the first 20 s of the video. |
| Judges can't log into your Gmail | The demo video is enough. Also ship a **seeded demo mode** (fake data, real OpenUI rendering) on the live link. |
| Google OAuth "unverified app" screen | Use Composio-managed auth configs for the demo. Add test users. The video doesn't depend on it. |
| Scope creep in 10 days | Hard MVP cut (doc 05). Three integrations, six card types. |

## Verdict

**Yes, a strong fit for the Application track, provided OpenUI renders the action items.** Estimated competitiveness: top tier on *interface fit*, with *usefulness* strong by default. The outcome will turn on *polish*, so protect the last 3 days for UX and the video.

---

## Second event: AWS "Amplify Your Ideas" (added 2026-12-10)

**Verdict: a good fit, if the organisers confirm cross-submission.** The app must be deployed on AWS Amplify (free tier) and built with the AWS Agent Toolkit's `aws-amplify` skill, and it is judged on creative use of Amplify and AWS, craft, usefulness, and storytelling (25% each). Actionbox enters `#workplace-efficiency` (category champion: $15k cash + $5k credits). We moved the stack to Amplify Gen 3 so one deployment serves both events.

**The one risk:** the AWS rule requires "an app that has not been published before", and the Burn The Chat entry is public from Dec 20. The owner must ask the AWS organisers first (`12-owner-setup-checklist.md`, Step 1). Full plan: `11-aws-amplify-hackathon.md`.
