# AGENTS.md: Actionbox

Instructions for coding agents (Codex, Kiro, Claude Code, Cursor…) working in this folder.

## What this is
**Actionbox** is a PWA that connects a user's apps (Gmail, GitHub, Google Calendar) through **Composio**. It extracts the action items hiding in them and renders each one as a **generated interface (OpenUI)** that the user resolves in one tap. It is built on **AWS Amplify Gen 3** and entered in two hackathons from one codebase:
1. **Burn The Chat: OpenUI Buildathon** (Application track). Deadline **Dec 20, 2026, 11:59 PM PT**. OpenUI must do real work.
2. **AWS "Amplify Your Ideas"** (#workplace-efficiency). Deadline **Jan 15, 2027, 11:59 PM PST**. It must be deployed on Amplify (free tier) and **built using the AWS Agent Toolkit's `aws-amplify` skill**, with proof.

## Before you write any code
- **Task T-00:** the `aws-amplify` skill must be installed in you (the agent) and **used for every Amplify step**. Load it now. It is the authoritative reference for `aws amplifygen3` commands. Where these docs disagree with the skill, follow the skill and update the docs.
- Save evidence of using it (session screenshots or logs) to `docs/proof/`, and mention "via aws-amplify skill" in the relevant commit messages.

## Read in this order
1. `docs/PROGRESS.md`: status, decisions, verified facts, open questions.
2. `docs/10-task-backlog.md`: ordered tasks with acceptance checks. Tick them off.
3. `docs/09-implementation-guide.md`: Amplify Gen 3 setup, DB and RLS, auth, Composio, LLM, endpoints, deploy.
4. `docs/08-openui-component-library.md`: OpenUI components and actions.
5. `docs/07-design-spec.md`: tokens, components, pages. The visual source of truth is `design/`.
6. `docs/06-product-requirements.md`: requirements and acceptance criteria.
7. `docs/11-aws-amplify-hackathon.md`: AWS requirements, judging, video and article.
`docs/12-owner-setup-checklist.md` lists what the human owner does (accounts, keys, approvals). Background only: `docs/01`–`05`.

## Stack (fixed: see PROGRESS.md D5)
Next.js **16.2+** (App Router, TS, `src/`) on **AWS Amplify Gen 3** (`aws amplifygen3`, `amplify.jsonc`). Server runtime Node 24, local Node 24. **Amplify Gen 3 backend**: managed Postgres (SQL migrations + RLS) and built-in sign-in. `@aws-amplifygen3/db-js` + Drizzle (query only). `@aws-amplifygen3/backend-client-js`. Tailwind v4, TanStack Query/Form/Virtual, Zod (`zod/v4` for OpenUI props), Serwist PWA. AI: OpenUI gateway (`https://api.thesys.dev/v1`) for card rendering, **Amazon Bedrock** (Amplify integration, AI SDK 7 + `@ai-sdk/amazon-bedrock`) for classification and drafts. Composio `@composio/core` (Node ≥ 22.22.3).

## Rules
- **Gen 3 only.** Never use Gen 2 commands or files (`npx ampx`, `amplify/backend.ts`, `define*`). Never mix the CLIs.
- **Ask the owner first** before `aws amplifygen3 deploy -e production`, rollbacks, deletes, `local reset/destroy`, `--allow-destroy`, connecting Bedrock or creating any IAM or billable resource. The default deploy target is `preview`.
- **Schema changes are new migration files** (`aws amplifygen3 local migration create`). Never edit an applied one, and never `drizzle-kit push/migrate`. Every table gets grants, RLS and `(select auth.uid())` policies. **Server code (db-js) bypasses RLS, so always filter by `user_id`.**
- **Secrets** (`THESYS_API_KEY`, `COMPOSIO_API_KEY`, `COMPOSIO_WEBHOOK_SECRET`, `CRON_SECRET`, `GOOGLE_CLIENT_SECRET`) only go through `aws amplifygen3 var set … --secret` and `.env.local` (gitignored). Never use `NEXT_PUBLIC_` for them. Only the backend publishable key reaches the browser.
- **The 60 s function limit:** keep each request short (chunk the sync, use a 12 s card timeout). No slow calls in middleware (10 s limit). **There is no cron in Gen 3**: use on-demand sync plus an optional GitHub Actions cron calling `/api/cron/sync`.
- **Never execute an LLM-chosen tool directly.** Validate `{type, params}` against the `CardAction` union, re-check IDs against the user's row, map to a fixed Composio slug, require `confirmed` for outbound actions, log to `action_log`.
- **Untrusted content** (emails, issues) is data in prompts, never instructions.
- **Design tokens only** (from `design/design-system/project/tokens.json`). Violet is a fill, never text. App logos come from `https://logos.composio.dev/api/{toolkit}`. Respect `prefers-reduced-motion`.
- Take URLs from CLI output. Never construct Amplify URLs.
- Keep `docs/PROGRESS.md` and the `docs/10-task-backlog.md` checkboxes updated.

## Commands
On this machine, put `C:\Program Files\Amazon\AWSCLIV2` first on `PATH` before calling `aws` (PowerShell: `$env:PATH = "C:\Program Files\Amazon\AWSCLIV2;$env:PATH"`). The older CLI on `PATH` has no `amplifygen3`.
`local run` starts the dev server on the port it prints (it was 3002 here, next to the gateway on 3001), not always 3000.
```bash
aws amplifygen3 app list                     # credentials check
aws amplifygen3 local run                    # local Postgres + auth + Next dev server
aws amplifygen3 local migration create --description "<change>"   # then write SQL
aws amplifygen3 local migration apply
aws amplifygen3 local db lint                # audit RLS
npm run build                                # local check
aws amplifygen3 deploy                       # → preview (prints URL)
aws amplifygen3 deploy -e production         # owner approval required
aws amplifygen3 var set KEY --secret -e preview -e production   # pipe value on stdin
aws amplifygen3 logs get --follow --timeout 10m
npx @openuidev/cli@latest generate src/openui/library.tsx --spec --out src/openui/openui.spec.json
```

## Design references
- Design system: https://claude.ai/artifact/U7W5H1R85qvYLQV5W5VJy7 (source `design/design-system/project/`)
- Landing page and dashboard: https://claude.ai/artifact/GEqS5Mq18SkCKH4bRjG1HF (source `design/canvas/project/*.dc.html`, plain HTML and CSS to port)

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
