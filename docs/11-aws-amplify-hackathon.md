# 11: AWS "Amplify Your Ideas" hackathon plan

Page: https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae · Runs **Dec 7, 2026 – Jan 15, 2027, 11:59 PM PST**.
Prizes: per category, a $15k + $5k-credit champion and a $5k + $5k-credit runner-up, plus a re:Invent 2027 demo feature and swag. Status of our entry: **planned** (we build once, on Amplify, for both hackathons).

## 1. Requirements → how Actionbox meets them

| Requirement (from the page) | Our plan | Owner |
|---|---|---|
| Builders 18+ with a builder.aws.com profile. Some countries are excluded (the list is on the Rules tab, which we couldn't read). | Check your country on the Rules tab | You |
| **Agent Toolkit:** "Proof that the Amplify skill was installed in the AWS Agent Toolkit, and used to build your app" | Backlog T-00, owner checklist Step 5. Keep proof in `docs/proof/` | You + agent |
| **Amplify deployment:** "A web app deployed on AWS Amplify, built on the Amplify free tier" | Amplify Gen 3, Basic ($0) plan, Next.js 16.2+ | Agent |
| **Live app** at a public URL during judging ("Apps that are not live do not move on to judging") | Production environment, demo mode, keep-warm cron, check `backend info` weekly until Feb 22 | Agent + you |
| **Repo** with code and a README | Public GitHub repo. README covers setup, architecture, AWS services and proof links | Agent |
| **Demo video**, under 3 minutes | §4 | You |
| **Article**, 500+ words: overview, problem, an "aha" moment, a tip or resource, lessons learned, running cost | §5 | You (the agent drafts it) |
| **One category tag** | `#workplace-efficiency` | You |
| **Original work:** "An app that has not been published before" | ⚠️ **Cross-submission risk:** Burn The Chat makes it public on Dec 20. Ask the organisers first (checklist Step 1) | You |

## 2. Judging (25% each) → what to emphasise

| Criterion | How we score |
|---|---|
| **Technical innovation:** "how creatively it uses Amplify and other AWS services" | Amplify Gen 3 **hosting + managed Postgres with RLS + built-in sign-in + Bedrock integration** (Nova or Claude for triage and drafts) + generative UI (OpenUI) + Composio. Show the architecture diagram in the article. |
| **Craft and execution:** "clean, responsive UI, solid error handling, a well-organized repo, and a README" | The design system, mobile layout, error and empty states, template fallback cards, typed Zod boundaries, tests, a clean README |
| **Usefulness and impact** | A real daily problem (triaging work across 3+ apps). Show minutes saved and the burn count |
| **Creativity and storytelling** | The "burn the backlog" story, the before/after (chat wall of text → interface), a strong article and video |

## 3. AWS services used (for the README and article)
| Service | Role |
|---|---|
| **AWS Amplify Gen 3 Hosting** | Next.js 16 SSR with streaming, preview/production environments, Git deploys |
| **Amplify Gen 3 backend: Postgres** | Action items, connections, card cache, action log. RLS on every table |
| **Amplify Gen 3 backend: sign-in** | Email/password and Google sign-in, sessions |
| **Amazon Bedrock** (Amplify integration) | Triage classifier and AI reply drafts (Nova Micro or Claude Haiku) |
| **AWS WAF** (managed by Amplify) | Default managed firewall on every app |
| **AWS Agent Toolkit + aws-amplify skill** | How the app was built (proof) |
External: OpenUI (generative UI rendering, Burn The Chat requirement) and Composio (OAuth + Gmail/GitHub/Calendar tools).

## 4. Video (< 3 min): the AWS cut
Reuse the Burn The Chat recording and add AWS sections:
| Time | Content |
|---|---|
| 0:00–0:15 | Problem: 8 apps, and AI chat gives a wall of text. The text burns away. |
| 0:15–0:45 | Connect Gmail, GitHub and Calendar (Composio), then the inbox fills with cards. |
| 0:45–1:30 | Resolve 3 items: approve a PR, send an AI-drafted reply (Bedrock), move a conflicting meeting. Then the Ask bar answers with UI. |
| 1:30–2:15 | **How it's built on AWS:** architecture diagram, Amplify Gen 3 (hosting + Postgres + sign-in), Bedrock, and a clip of the agent using the **aws-amplify skill** (proof). |
| 2:15–2:45 | PWA install on a phone, inbox zero, the cost to run ($0 on the Amplify Basic plan + about $X of Bedrock). |
| 2:45–3:00 | Logo, live URL, repo. |

## 5. Article outline (500–900 words, Builder Center)
1. **Overview:** what Actionbox is, in two sentences, plus the live link.
2. **The problem:** action items scattered across apps, and why chat answers don't help.
3. **How I built it:** Amplify Gen 3 (hosting, Postgres + RLS, sign-in), Bedrock for triage, OpenUI for generative cards, Composio for app auth. Include the architecture diagram, and **how the Agent Toolkit's aws-amplify skill drove the build** (with screenshots).
4. **The "aha" moment:** e.g. realising the answer should be the interface, or that Amplify Gen 3 gives Postgres with RLS and sign-in in one config file.
5. **A tip or resource:** e.g. "Use `aws amplifygen3 local run` for the full local stack", or "pin a Bedrock inference profile with `--arn`".
6. **Lessons learned:** the 60 s function limit led to chunked sync, there's no cron so sync runs on demand, and so on.
7. **What it costs to run:** the Amplify Basic plan is $0 (list its limits), Bedrock costs about $0.0X per 100 classifications, Composio free (10k calls), OpenUI free (3k calls).

## 6. Timeline (after Burn The Chat)
| Dates | Work |
|---|---|
| Dec 10–20 | Build the MVP on Amplify (backlog Phases 0–3) and submit Burn The Chat. |
| Dec 21–31 | AWS-focused polish: Bedrock drafts (T-30), architecture diagram (T-32), mobile polish, error handling, tests (T-33), keep-warm cron (T-31). |
| Jan 1–10 | Live triggers (T-26) and Slack (T-27) if time allows. Write the article. Record the 3-minute video. |
| Jan 11–15 | Submit on Builder Center (T-35) with the category tag and the proof. |
| Jan 15–Feb 22 | Keep it live: check `aws amplifygen3 backend info` weekly, and confirm the demo link works. Finalists get one revision week (week of Feb 1). |
