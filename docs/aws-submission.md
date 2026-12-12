# AWS Amplify Your Ideas: submission fields

## Title
Actionbox

## Description
Every to-do hiding in Gmail, GitHub and Calendar, turned into a live card you finish in one tap, built on AWS Amplify Gen 3 with Amazon Bedrock.

## Cover image
`docs/cover.png` (1920×1080)

## Video
https://youtu.be/L3fj5PxKGRw

## Tags (max 4)
`workplace-efficiency` · `generative-ai` · `productivity` · `nextjs`

## AWS services (max 4)
AWS Amplify · Amazon Bedrock · Amazon Transcribe · AWS IAM

## Body (Markdown)

---

**Actionbox** finds the action items hiding across Gmail, GitHub and Google Calendar, and turns each one into a small generated interface you resolve in one tap: approve the pull request, send the reply, accept the invite, move the meeting. It runs on **AWS Amplify Gen 3** with **Amazon Bedrock** and **Amazon Transcribe**.

▶️ **Demo video:** https://youtu.be/L3fj5PxKGRw
🌐 **Live app:** https://preview-wbqf--actionbox.amplify.app (open `/demo` to try it without signing in)
💻 **Code:** https://github.com/amit-ksh/actionbox

![Actionbox](https://raw.githubusercontent.com/amit-ksh/actionbox/main/docs/cover.png)

### The problem

My work arrives in three apps. A teammate needs a review, a client needs a sign-off on a contract clause, two meetings overlap at 3 PM. Each lives in a different tab, and each takes a few minutes of opening, finding context and clicking through.

AI assistants were supposed to help, but when I ask one "what needs me today?", I get a wall of text. I still have to read it, open every app, and do the work myself. The answer is a paragraph, but what I need is the button.

### What Actionbox does

1. **Connect** Gmail, GitHub and Calendar once (hosted OAuth through Composio).
2. **Triage.** Actionbox reads the last week of email, pull requests, issues and invites. Newsletters and notifications are dropped before the model sees them, and **Amazon Bedrock (Nova Micro)** decides which of the rest really need you, with a priority and a due date.
3. **Act.** Each item opens as a card generated with OpenUI: a PR card with the diff and checks, an email card with three AI drafts in different tones, a conflict card with a timeline and the slots free for everyone. One tap, a confirmation, and the action happens in the real app.
4. **Ask.** "What's urgent today?" returns a screen (counts, a table, where to start), never prose.
5. **Compose.** Type or say "@gmail email Priya the Q1 deck link". **Amazon Transcribe** handles the voice, **Bedrock** turns the request into an editable card, and nothing is sent until you confirm.

### How I built it on AWS

Actionbox is one Next.js 16 app on **AWS Amplify Gen 3**, configured from a single `amplify.jsonc`:

- **Amplify Hosting** runs the Next.js server with streaming responses, so cards stream in as the model writes them. There are separate preview and production environments.
- **Amplify's managed Postgres** stores items, connections, a card cache and an action log. Schema changes are SQL migrations, and **every table has row-level security** with `auth.uid()` policies.
- **Amplify's built-in sign-in** gives email and password with email verification and password reset, with no extra auth service.
- **Amazon Bedrock** comes through Amplify's Bedrock integration (`aws amplifygen3 integration connect bedrock`), pinned to the Nova Micro inference profile. The app reads the region and model id from injected variables and calls it with the AI SDK.
- **Amazon Transcribe Streaming** powers dictation in the composer.
- **AWS IAM:** the preview environment runs under a least-privilege runtime role that can call only the pinned Bedrock model and Transcribe.

The whole build was driven by a coding agent with the **AWS Agent Toolkit's `aws-amplify` skill** loaded: creating the app, adding the backend, writing migrations and RLS policies, setting secrets, connecting Bedrock and deploying. Every one of those steps is logged in [`docs/proof/`](https://github.com/amit-ksh/actionbox/tree/main/docs/proof), and the commits made through the skill say "via aws-amplify skill".

### Safety by design

The model suggests, the user decides. A card's buttons are typed actions. The server validates every one against an allow-listed union, re-checks every id (thread, repo, PR, event) against the user's own stored item, requires an explicit confirmation for anything outbound, maps it to a fixed tool, and logs it. Email and issue text goes into prompts as data, never as instructions. The pages ship a nonce-based Content Security Policy with no `unsafe-inline` scripts.

### The "aha" moment

Two of them. First: **the answer should be the interface.** Once I stopped asking the model for text and asked it for a component tree, the whole product clicked. A review request is not a summary, it's an Approve button with the diff next to it.

Second: **Amplify Gen 3 gave me a database with RLS, sign-in and hosting in one config file.** I expected to wire three services together. Instead `aws amplifygen3 local run` started Postgres, auth and the dev server together, and the same config deployed to the cloud.

### A tip

Pin your Bedrock model when you connect it: `aws amplifygen3 integration connect bedrock --name my_ai --arn <inference-profile-arn>`. Amplify then injects `BEDROCK_MODEL_ID`, and the session policy only allows that model, so a typo or a prompt can't send traffic (and cost) to a bigger one.

### Lessons learned

- **Design for the 60-second limit.** Each request on Amplify Hosting has 60 seconds. Sync runs one app per request, skips unchanged items by content hash, and stops early before the deadline, so even a big inbox never times out.
- **There is no cron, and that's fine.** Sync runs when you open the app or press Refresh, and an optional GitHub Actions schedule calls a protected endpoint to keep things fresh.
- **Real data is weirder than test data.** Google drops the year from calendar invite subjects when the date is this year, and an event can end on another day. My parser assumed a year, so real invites lost their time and their RSVP buttons until I tested against my own inbox.
- **Always have a fallback.** If a generated card takes longer than 12 seconds or fails to parse, a deterministic template card renders instead, so the user never waits on a spinner.

### What it costs to run

- **AWS Amplify:** the free Basic plan, $0 (hosting, Postgres and sign-in within its limits).
- **Amazon Bedrock (Nova Micro):** a fraction of a cent per classification or draft, so cents a month for one person.
- **Amazon Transcribe:** billed per second of dictation, only when the microphone is used.
- **Composio** and the **OpenUI gateway** both have free tiers that cover personal use.

Actionbox is my answer to "too many tabs": burn the backlog, not the chat.

---
