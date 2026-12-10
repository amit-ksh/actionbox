# Actionbox: progress and handoff log

> **Read this first** if you are an agent (Codex, Kiro, Claude Code…) picking up the project. Next, read `../AGENTS.md`, then `10-task-backlog.md`. The human owner's to-do list is `12-owner-setup-checklist.md`.
> Last updated: **2026-12-10**.
> Deadlines: **Burn The Chat on Dec 20, 2026, 11:59 PM PT** (Application track) · **AWS Amplify Your Ideas on Jan 15, 2027, 11:59 PM PST** (#workplace-efficiency).

## 1. Status at a glance

| Area | Status | Where |
|---|---|---|
| Hackathon research and fit (both events) | ✅ Done | `01-hackathon-fit.md`, `11-aws-amplify-hackathon.md` |
| Business model | ✅ Done | `02-business-model.md` |
| Product features and MVP scope | ✅ Done | `03-product-features.md`, `06-product-requirements.md` |
| Architecture: **Amplify Gen 3 first** | ✅ Done (verified Dec 10) | `09-implementation-guide.md` |
| Build plan, backlog, owner checklist | ✅ Done | `05-build-plan.md`, `10-task-backlog.md`, `12-owner-setup-checklist.md` |
| Design system | ✅ Done | https://claude.ai/artifact/U7W5H1R85qvYLQV5W5VJy7 · `../design/design-system/project/` |
| Landing page design (animated, v2) | ✅ Done | https://claude.ai/artifact/GEqS5Mq18SkCKH4bRjG1HF · `../design/canvas/project/Main.dc.html` |
| Dashboard design (interactive, v2, real logos) | ✅ Done | Same canvas · `Dashboard.dc.html` |
| Design → code spec, OpenUI spec | ✅ Done | `07-design-spec.md`, `08-openui-component-library.md` |
| **Owner setup** (accounts, AWS CLI, Agent Toolkit, keys) | ⬜ **Not started** (owner) | `12-owner-setup-checklist.md` |
| **Cross-submission confirmation from AWS organisers** | ⬜ **Pending** (owner) | Checklist Step 1 |
| **Code** | 🟡 Core built and on preview (demo mode end to end). **Blocked:** real Composio data (invalid key), Bedrock (needs owner go-ahead) | Backlog: T-04 preview check, T-06–T-10, T-13, T-14, T-24 |
| Mobile design | ⬜ Spec only | `07-design-spec.md` |
| Videos, AWS article, submissions | ⬜ Not started | `05`, `11` |

## 2. Key decisions (do not re-litigate)

| # | Decision | Why |
|---|---|---|
| D1 | Burn The Chat: **Application** track | Judged on usefulness, interface fit and polish. |
| D2 | **OpenUI renders every action card and Ask answer** | A Burn The Chat requirement, and the product thesis. |
| D3 | **Composio** for app OAuth and tool execution (session API) | Managed OAuth, so no Google/GitHub app reviews. |
| D4 | MVP integrations: Gmail, GitHub, Google Calendar. Slack is stretch. | Time. |
| D5 | **Stack: Next.js 16.2+ on AWS Amplify Gen 3** (hosting + managed Postgres with RLS + built-in sign-in), Tailwind v4, TanStack, Zod, Drizzle (query only, via `db-js`), Serwist PWA. *Replaces the earlier Vercel / Neon / Better Auth plan.* | Required by the AWS hackathon. One deployment serves both. Gen 3 is AWS's recommended generation. |
| D6 | Card buttons use OpenUI `defineAction`, re-validated on the server (allow-listed Zod union) | Security. |
| D7 | **LLM split:** the OpenUI gateway renders cards (it repairs streamed OpenUI Lang, free plan 3k calls), and **Amazon Bedrock** (Amplify integration) handles classification and drafts | Burn The Chat needs OpenUI, and AWS judging rewards AWS services. |
| D8 | Demo mode with seeded data and no OAuth or LLM calls | For judges and voters, and cheap on the free tier. |
| D9 | App logos from `https://logos.composio.dev/api/{toolkit}` | Verified. Simple Icons has no Slack. |
| D10 | Brand: paper / ink / violet / lime, bold outlines, hard shadows, pixel field | The owner's references. |
| D11 | **One codebase for both hackathons.** Submit Burn The Chat first, then polish for AWS. | Reuse, as long as the AWS organisers confirm cross-submission (Step 1). |
| D12 | **Built with the AWS Agent Toolkit `aws-amplify` skill from T-00**, with proof in `docs/proof/` | An AWS requirement. The skill is also the authority on Gen 3 commands. |
| D13 | Sync is on demand (on open and on Refresh) plus an optional GitHub Actions cron | Gen 3 has no cron or functions, and requests time out at 60 s. |

## 3. Verified facts (official docs, 2026-12-10)

**Hackathons**
- Burn The Chat: OpenUI must do real work. Submit a repo, a ~1-minute video, and a **public X/LinkedIn post tagging @openuidev**. The first 150 accepted builds get $100 in credits. Edits are allowed until Dec 20.
- AWS Amplify Your Ideas: the app must be deployed on Amplify, built on the free tier, live at a public URL through judging (until about Feb 22), and built with **proof of the Agent Toolkit Amplify skill**. It also needs a repo + README, a **video under 3 minutes**, an **article of 500+ words**, one category tag, and must be "an app that has not been published before". Judging is 25% each on technical innovation (creative use of Amplify and AWS), craft, usefulness, and storytelling.

**AWS Amplify Gen 3** (from the official `aws-amplify` skill in github.com/aws/agent-toolkit-for-aws)
- CLI `aws amplifygen3` (AWS CLI v2 latest). Project file `amplify.jsonc`. Never mix with Gen 2.
- Next.js adapter: 15.5.15+ / 16.x, with **16.2+ recommended**. Server on **Node 24**. Streaming is supported. **60 s function timeout**, 10 s for middleware.
- Backend: managed Postgres, SQL migrations (`local migration create/apply`), RLS on by default, built-in sign-in (email/password, magic link, Google and other social providers, hosted pages), SDKs `@aws-amplifygen3/backend-client-js` and `@aws-amplifygen3/db-js` (Drizzle supported). The local stack needs Docker.
- **Not available:** cron or scheduled jobs, separate serverless functions, WebSockets or realtime, file storage (except via an S3 integration).
- Secrets: `printf %s "$V" | aws amplifygen3 var set KEY --secret`. They take effect on the next deploy and are server-only.
- Bedrock: `aws amplifygen3 integration connect bedrock --name …`, which provides `BEDROCK_REGION` (and `BEDROCK_MODEL_ID` with `--arn`). Use AI SDK 7 + `@ai-sdk/amazon-bedrock`.
- Free **Basic plan** ($0, never bills, pauses when a limit is exceeded): 25 apps, 2 backends, 5 vCPU-hrs + 400 GB-hrs, 100 BCU-hrs per backend, 1 GB DB, 100 GB transfer, 1M requests. **An unused backend is paused on the free plan**, so `backend resume` brings it back.
- Agent Toolkit: `aws configure agent-toolkit`, `aws agent-toolkit add-skill --skill-name aws-amplify`, `aws agent-toolkit list-installed-skills`. Per-agent plugins: Claude Code `aws-core@claude-plugins-official`, Codex `codex plugin marketplace add aws/agent-toolkit-for-aws`, Kiro `npx skills add aws/agent-toolkit-for-aws/skills` (+ MCP). The service runs in us-east-1.

**OpenUI:** `defineComponent`, `createLibrary`, `defineAction`, `action()`, `useTriggerAction()`, `reactive()`, `useStateField()`, `<Renderer … onAction>`. The event is `{type, params, humanFriendlyMessage, formState, formName}`. Gateway free plan: 3,000 calls/month. Free-token models allow about 100 calls a day.

**Composio:** `@composio/core` (ESM, Node ≥ 22.22.3). Free plan: 10k tool calls/month. Webhooks must get a 2xx within 3 s. **All 14 slugs the app uses verified on 2026-12-10** with `scripts/verify-slugs.mjs` (API v3.1, `GET /tools/{slug}`), and the code's arguments match their schemas (`*` = required):
- Gmail: `GMAIL_FETCH_EMAILS` (query, max_results, user_id), `GMAIL_REPLY_TO_THREAD` (thread_id*, message_body), `GMAIL_ADD_LABEL_TO_EMAIL` (message_id*, remove_label_ids), `GMAIL_GET_PROFILE`.
- GitHub: `GITHUB_GET_THE_AUTHENTICATED_USER`, `GITHUB_SEARCH_ISSUES_AND_PULL_REQUESTS` (q*), `GITHUB_GET_A_PULL_REQUEST` (owner*, repo*, pull_number*), `GITHUB_LIST_PULL_REQUESTS_FILES` (owner*, repo*, pull_number*), `GITHUB_CREATE_A_REVIEW_FOR_A_PULL_REQUEST` (owner*, repo*, pull_number*, event, body), `GITHUB_CREATE_AN_ISSUE_COMMENT` (owner*, repo*, issue_number*, body*), `GITHUB_UPDATE_AN_ISSUE` (owner*, repo*, issue_number*, state).
- Calendar: `GOOGLECALENDAR_EVENTS_LIST` (calendarId, timeMin, timeMax), `GOOGLECALENDAR_PATCH_EVENT` (calendar_id*, event_id*, rsvp_response, start_time, end_time), `GOOGLECALENDAR_FIND_FREE_SLOTS` (items, time_min, time_max).
- Also verified earlier from docs: `GMAIL_CREATE_EMAIL_DRAFT`, `GMAIL_BATCH_MODIFY_MESSAGES`, `GOOGLECALENDAR_CREATE_EVENT`, trigger `GMAIL_NEW_GMAIL_MESSAGE`.
- API key: scoped project key (`ak_…`) with Auth configs R/W, Connected accounts R/W, Tools R, Toolkits R, Tool execution (Legacy) W, Session management R/W, Session tool execution W, Observability R. The app uses direct execution (`tools.execute`), which needs **Tool execution (Legacy)**.

## 4. Open questions

1. **Can one project be entered in both hackathons?** The AWS rule says "not published before". The owner asks the organisers (checklist Step 1). *Answer: pending.*
2. GitHub Composio tool slugs (T-06). **Blocked:** the `COMPOSIO_API_KEY` in `.env.local` (`ck_…`) is rejected by `backend.composio.dev` with `APIKey_InvalidAPIKey` (401) on every endpoint. Composio project API keys normally start with `ak_`. Slugs the code uses (unverified until a valid key): see `SLUGS` in `src/server/composio.ts`; re-check with `node --env-file=.env.local scripts/verify-slugs.mjs`.
6. **Bedrock:** the `BEDROCK_API_KEY` belongs to another AWS account (652086271768) whose Organization SCP denies `bedrock:CallWithBearerToken`, so it cannot be used. The plan is the Amplify Bedrock integration on the `actionbox` account (`aws amplifygen3 integration connect bedrock`), which needs the owner's go-ahead. Until then the app classifies with the OpenUI gateway model and a deterministic fallback.
3. Exact grant role names for RLS and the `db-js` connector method names. Confirm with the skill's `backend-auth-grants-rls.md` and `backend-database-orm.md` during T-04.
4. The AWS rules tab (excluded countries, team size). The owner checks it.
5. Does the free-plan backend pause happen during judging? Mitigation: the keep-warm cron (T-31) plus weekly checks (T-36).

## 5. Change log

| Date | Change |
|---|---|
| 2026-12-10 | Planning docs 01–05 written. |
| 2026-12-10 | Design system v1, then landing page and dashboard v1. |
| 2026-12-10 | Landing v2 (animated hero, ticker, illustrated steps, anatomy, rising logos, burn-log footer). Dashboard v2 (real logos). |
| 2026-12-10 | Handoff docs 06–10, `PROGRESS.md`, `AGENTS.md`. |
| 2026-12-10 | **Switched to an Amplify Gen 3-first plan** to also enter AWS Amplify Your Ideas: rewrote 09 and 10 and AGENTS.md, added 11 (AWS plan) and 12 (owner checklist). Decisions D5, D7, D11–D13. |
| 2026-12-10 | Owner AWS setup verified: standalone account (no Organization), CLI profile `actionbox`, us-east-1, AWS CLI 2.43.6, `amplifygen3 app list` OK, aws-amplify skill installed for Kiro, `.kiro/settings/mcp.json` added. Note: member accounts of an AWS Organization can have SCPs that deny `amplifygen3`, so use a standalone account. |
| 2026-12-10 | **T-00 done** (Kiro, via aws-amplify skill): `list-installed-skills` shows `aws-amplify` for Kiro, and `amplifygen3 app list` works (no apps yet). Proof log in `docs/proof/t00-toolkit-check.log`, checklist in `docs/proof/README.md`. Screenshots pending from the owner. **Gotcha:** two AWS CLIs are installed. The `PATH` one (`%LOCALAPPDATA%\Programs\Amazon\AWSCLIV2`, 2.35.21) has no `amplifygen3`, so put `C:\Program Files\Amazon\AWSCLIV2` (2.43.6) first, or uninstall the old one. |
| 2026-12-10 | `.env.local` created locally (gitignored) with `COMPOSIO_API_KEY`, `THESYS_API_KEY`, `BEDROCK_API_KEY` and a generated `CRON_SECRET` set; `COMPOSIO_WEBHOOK_SECRET` and `GOOGLE_CLIENT_SECRET` empty; `OPENUI_MODEL`, `AI_MODEL_ID`, `APP_URL` defaults. Added `.env.example` (key names only). Cloud `aws amplifygen3 var set --secret` pending until the Amplify app exists (T-01/T-07). **Open question for the owner:** `BEDROCK_API_KEY` is a Bedrock API key (bearer token), whereas 09 plans the Amplify Bedrock integration with IAM credentials. |
| 2026-12-10 | **T-01 done** (Kiro, via aws-amplify skill): Next.js 16.5.1 (React 19.3.1, Tailwind v4, `--no-cache-components`) scaffolded at the repo root; `engines.node >=22.22.3`, `.nvmrc` 24. `aws amplifygen3 create --name actionbox` made the app (preview + production environments, `deploy.build` = `npx @aws-amplifygen3/adapter-nextjs`), then `aws amplifygen3 local backend add` (the skill's command for an app that already has `amplify.jsonc`) added `"backend": {}`, `migrations/`, `.secrets/` and the client SDKs. App deps from 09 §1 installed. `local run` OK (dev server on http://localhost:3002, gateway 3001; page 200), stopped with `local stop`. First `aws amplifygen3 deploy` to preview succeeded: https://preview-wbqf--actionbox.amplify.app (200, backend READY, /health 200). Logs: `docs/proof/t01-create.log`, `t01-deploy.log`. |
| 2026-12-10 | **T-01 done** (via aws-amplify skill): Next.js 16.5.1 scaffold, `amplifygen3 create --name actionbox`, `local backend add`, deps from 09 A1. First preview deploy 7s2uoknx71 succeeded, URL from CLI: https://preview-wbqf--actionbox.amplify.app (200), backend READY. `local run` serves http://localhost:3002 with backend at :3001 (health 200). Logs in `docs/proof/t01-*.log`. Agent note: start `local run` with `Start-Process` (the agent's background mode loses it). |
| 2026-12-10 | **T-02 + T-03 done**: tokens from tokens.json in `globals.css` (light + `[data-theme=dark]`, mapped into Tailwind `@theme`), next/font Inter Tight / Inter / JetBrains Mono, bundle.css ported to `components.css`, React components in `src/components/ui`. `/dev/tokens` shows both themes, `/dev/ui` shows every 07 A3 component (headless-Edge screenshot checked). shadow-violet follows tokens.json (6px). |
| 2026-12-10 | **T-04 (local) done** (via aws-amplify skill): migration `20261210101901_core_tables` (owner columns are `text` referencing `auth."user"`, per the skill; 09 �4 said uuid), grants + RLS + `(select auth.uid())` policies, `card_cache` server-only (the only `local db lint` warning, intended). `backend.auth` email/password. Server-side sign-in/up per `backend-sdk-server.md`. `scripts/check-auth.mjs` passes locally (sign up ? reload ? sign out ? blocked ? sign in). Preview deploy fgccgphs6y applied the migration. **Preview sign-up check waits for the owner's go-ahead** (it creates a test user). |
| 2026-12-10 | **T-05 done:** OpenUI library (23 components, 14 actions), gateway model `google/gemini-3.6-flash-free` streams a full card in ~4.5 s; `scripts/check-openui.mjs` shows `{type:"ApprovePR", params:{�number:412}}`. Findings: action steps in Lang are **positional** (`@ApprovePR(id, owner, �)`); a library action fired from code must be an action-plan step (`{steps:[{type:"custom_action", name, params}]}`); server routes can't import hook-using components, so schemas live in `src/openui/defs.ts` and the server builds a React-free library. |
| 2026-12-10 | **T-11/T-12/T-15�T-23, T-25, T-32 built.** Inbox ported from Dashboard.dc.html (sidebar, stats, filters, buckets, OpenUI detail card, burn animation, undo toasts, Ask, keyboard j/k/e/s/#/r/?//, mobile bottom sheet + swipe). Landing generated from Main.dc.html by `scripts/port-landing.mjs` (all animations, reduced motion, tokens only). Demo mode `/demo` (cookie, seeded items, pre-rendered template cards, simulated actions, zero API calls). PWA: manifest, icons, hand-written `public/sw.js` (replaces Serwist, whose Next plugin needs webpack), offline page, install prompt; CSP/HSTS in `next.config.ts`. README + `docs/architecture.svg`. Checks: `npm run build` OK, eslint 0 errors, `npm test` 17/17, `scripts/e2e-demo.mjs` all PASS on desktop and mobile, locally and on preview; SW active + manifest valid on preview (`scripts/check-pwa.mjs`). |
| 2026-12-10 | Cloud secrets set via `scripts/set-secrets.mjs` (stdin, never printed): `THESYS_API_KEY`, `COMPOSIO_API_KEY`, `CRON_SECRET` (secret), `OPENUI_MODEL`, `AI_MODEL_ID` (plain), preview + production. **Blocked:** Composio key invalid (401), Bedrock API key denied by another account's SCP. Code for T-06�T-10, T-13, T-14 (adapters, chunked sync, classify, executors, card cache) is written but cannot be verified until a valid Composio key exists. T-31 workflow written (`.github/workflows/cron-sync.yml`). |
| 2026-12-10 | **T-04 + T-07 done** (Kiro, via aws-amplify skill, owner approved). Bedrock: `integration connect bedrock --name actionbox_ai --arn <Nova Micro inference profile>` on preview + production, so the app may call only `us.amazon.nova-micro-v1:0` (`BEDROCK_REGION` and `BEDROCK_MODEL_ID` injected); preview redeployed. Check on preview with a throwaway user (created with `backend user create --email-verified`, deleted afterwards): sign-in 200; `/api/ai/ping` returns 401 signed out, **200 `{provider:"bedrock",text:"ok",ms:386}`** signed in, and 401 after sign-out; a signed-in `/inbox` redirects to onboarding (no connections yet). `db lint` on preview and locally reports only `card_cache no_api_grant`, which is intended (server-only table). `BEDROCK_API_KEY` is unused: it belongs to account 652086271768. Logs: `t04-signin-preview.log`, `t07-bedrock.log`, `t07-deploy.log`, `t07-vars.log`. |
| 2026-12-10 | **Real-data sync + connect fixes** (via aws-amplify skill). Root causes of 0 items: Gmail invitation emails had no handling (only a ~200-char preview reached Nova Micro, typed at best as reply_needed, else dropped), model skips/failures were silent, and the invite arrived 74 s before the last preview sync. Now `src/server/gmail-parse.ts` maps `Invitation:` emails to `meeting_invite` (time from subject, event id from the eid link, looked up read-only on the calendar; RSVP only when found, else Mark done + open in Gmail), bulk mail (promotions, no-reply, unsubscribe) is dropped without the model, classify uses `generateText` + `Output.object` and logs skips/failures, Calendar list passes `showHiddenInvitations`. `/api/connect` returns `alreadyConnected` instead of hitting Composio's MULTIPLE_CONNECTED_ACCOUNTS error. Tests 25/25, build OK, preview deploy 14myydtrnx. Debug: `scripts/debug-sync.mts`. |
| 2026-12-10 | **Sticky sidebar, Activity heatmap, connect any Composio app, theme toggle; full-page reload fix** (Kiro, via aws-amplify skill). Reload cause: the app sidebar (and Logo, onboarding, inbox/ask redirects) used plain `<a href>` / `window.location`, so every nav was a document load; now `next/link` + `router.push` (e2e window marker survives every sidebar click). Sidebar pinned at 100dvh under a sticky demo banner, `overflow: hidden` with height breakpoints (880/700/640 px). New `/activity` (52-week heatmap of `action_log` + resolved items, `GET /api/activity`, seeded in demo); `PATCH /api/items` now logs Snooze/Dismiss/MarkDone/Reopen. `/connections` 'All apps': Composio catalogue (top 1,000 by usage, cached 1 h, `GET /api/toolkits`), managed-OAuth apps connect via `authorize()`, others 'Needs setup'; migration `20261210121510` replaces the toolkit CHECK with a slug regex; sync/cron skip non-core. Settings page removed; light/dark toggle next to the sidebar logo (`ab-theme`, pre-paint script), dark fixes for toasts/banner/pressed shadow. |
| 2026-12-10 | **Nonce-based CSP** (Kiro, via aws-amplify skill). CSP moved from `next.config.ts` `headers()` to `src/proxy.ts`: a fresh nonce per page request, `script-src 'self' 'nonce-…' 'strict-dynamic'` with no `'unsafe-inline'` (`'unsafe-eval'` only in `next dev`); root layout puts the nonce on the theme script; matcher skips API, static assets, `sw.js`, manifest and prefetches. `/`, `/offline`, `/_not-found` and `/dev/*` are now dynamic. Landing markup had no inline scripts or handlers; no `eval`/`new Function` in the production chunks. New `scripts/e2e-csp.mjs` (`npm run test:csp`) + `tests/csp.test.ts`. All PASS desktop + mobile on local `next start` and on preview (deploy hyqimaw98h): header has a nonce, no CSP console errors, sign-in posts, SW active. See docs/09 §12. |
