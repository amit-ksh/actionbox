# Actionbox

**Burn the backlog, not the chat.** Actionbox connects Gmail, GitHub and Google Calendar through Composio, finds the action items hiding in them, and renders each one as a generated interface (OpenUI) that you resolve in one tap: approve the PR, send the reply, accept the invite, move the meeting.

[![Watch the Actionbox demo (2:24)](docs/cover.png)](https://youtu.be/L3fj5PxKGRw)

▶️ **[Watch the demo video (2:24)](https://youtu.be/L3fj5PxKGRw)**

- **Live (preview):** https://preview-wbqf--actionbox.amplify.app — open `/demo` for the seeded demo (no sign-in, no API keys, actions are simulated).
- **Production:** added after the production deploy (T-24).
- Built for **Burn The Chat: OpenUI Buildathon** (Application track) and **AWS Amplify Your Ideas** (#workplace-efficiency).

![Architecture](docs/architecture.svg)

## How it works

1. **Connect.** Composio's hosted OAuth links Gmail, GitHub and Calendar. The Composio user id is the Amplify user id.
2. **Extract.** `POST /api/sync` runs one toolkit per request (each well under the 60 s function limit): adapters fetch the last 7 days, unchanged items are skipped by content hash, Amazon Bedrock classifies email (newsletters and FYIs drop out), items are upserted, and anything resolved at the source auto-closes.
3. **Burn.** Each item opens as a card written in **OpenUI Lang**, streamed from the OpenUI gateway and rendered by `<Renderer>` with Actionbox's own component library (`src/openui`). Card buttons fire typed `defineAction` events (`@ApprovePR`, `@SendReply`, `@RSVP`, …). The server re-validates every event against an allow-listed Zod union, re-checks every id against the user's own row, requires `confirmed` for anything outbound, maps it to a fixed Composio tool slug, and logs it. A deterministic template card renders if generation fails or takes longer than 12 s.
4. **Ask.** The Ask bar answers with an OpenUI screen (metrics, item tables, charts), never prose. It is read-only.

## OpenUI usage

| Piece | Where |
|---|---|
| 23 components (`Card`, `CardHeader`, `PRSummary`, `DraftEditor`, `ToneChips`, `SlotPicker`, `ActionBar`, `MetricRow`, `ItemTable`, …) | `src/openui/components.tsx`, schemas in `src/openui/defs.ts` |
| 14 typed actions (`defineAction`) mirroring the server `CardAction` union | `src/openui/actions.ts`, `src/lib/schemas.ts` |
| Libraries (`Card` root for cards, `AnswerScreen` root for Ask) | `src/openui/library.tsx`; React-free copy for prompts in `src/openui/server-library.ts` |
| System prompt (`library.prompt()`), streaming, cache per `(item, version)`, 12 s fallback | `src/server/render-card.ts`, `src/app/api/cards/[id]/route.ts` |
| Template cards (fallback, demo mode, few-shot base) | `src/openui/templates.ts` |
| Reactive bindings (`$draft`, `$tone`, `$comment`, `$slot`) | `DraftEditor`, `ToneChips`, `ReviewBox`, `SlotPicker` |

## AWS services

- **AWS Amplify Gen 3 hosting** for the Next.js 16 app (Node 24 server, streaming responses), `preview` and `production` environments.
- **Amplify Gen 3 backend:** managed Postgres with SQL migrations and row level security (`migrations/`), built-in email/password sign-in (`amplify.jsonc`), `@aws-amplifygen3/db-js` + Drizzle on the server.
- **Amazon Bedrock** (Nova Micro, pinned inference profile) through the Amplify Bedrock integration (AI SDK 7 + `@ai-sdk/amazon-bedrock`) for triage, reply drafts and composer proposals. `AI_PROVIDER=bedrock` selects it for triage and drafts (`openui` uses the OpenUI gateway model); a deterministic classifier is the last fallback.
- **Amazon Transcribe Streaming** for dictation in the composer.
- **AWS IAM:** the preview environment runs under a least-privilege runtime role (Bedrock model + Transcribe only, policy in `infra/iam/`).
- Secrets live in Amplify (`aws amplifygen3 var set KEY --secret`), never in code or `NEXT_PUBLIC_*`.

## Built with the AWS Agent Toolkit

Every Amplify step was run by the coding agent (Kiro) with the AWS Agent Toolkit **`aws-amplify` skill** loaded. Proof: [`docs/proof/`](docs/proof/README.md) (CLI logs of `list-installed-skills`, `create`, `local run`, `deploy`; screenshots from the owner). Commits made through the skill say "via aws-amplify skill".

## Run it locally

Needs Node 24, Docker, AWS CLI v2 (latest) with `aws amplifygen3`, and AWS credentials.

```bash
npm ci
cp .env.example .env.local                   # fill in THESYS_API_KEY, COMPOSIO_API_KEY, CRON_SECRET, …
aws amplifygen3 local run                    # local Postgres + auth + Next dev server (applies migrations)
aws amplifygen3 local db lint                # audit RLS
npm test                                     # unit tests (schemas, id checks, templates, classifier)
node scripts/e2e-demo.mjs http://localhost:3000   # demo E2E in Microsoft Edge (add --mobile)
```

Deploy:

```bash
npm run build                                # local check
aws amplifygen3 deploy                       # preview; prints the URL
aws amplifygen3 deploy -e production         # owner approval required
printf %s "$KEY" | aws amplifygen3 var set KEY --secret -e preview -e production
```

Scheduled sync and keep-warm: `.github/workflows/cron-sync.yml` calls `POST /api/cron/sync` every 30 minutes with the `x-cron-secret` header (repo secrets `APP_URL`, `CRON_SECRET`).

## Project layout

```
amplify.jsonc            Amplify Gen 3 app, deploy and backend.auth
migrations/              SQL migrations (tables, grants, RLS, policies)
src/app/(marketing)      landing page (ported from design/canvas/project/Main.dc.html)
src/app/(app)            inbox, connections, onboarding, ask, settings
src/app/api              items, cards, actions, ask, sync, connect, connections, cron
src/openui               OpenUI library, actions, templates
src/server               auth, db, composio, adapters, classify, sync, actions, render-card, demo seed
design/                  design system and canvas designs (source of truth)
docs/                    plan, specs, progress log, proof
```

## Security

Card actions are allow-listed and re-validated on the server; the model never picks a tool. Emails and issues are fenced as untrusted data in every prompt. Server queries always filter by `user_id` (db-js bypasses RLS). CSP, HSTS, `X-Frame-Options` and friends are set in `next.config.ts`.
