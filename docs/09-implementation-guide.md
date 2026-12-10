# 09: Implementation guide (Amplify Gen 3 first)

Everything an agent needs to build Actionbox **on AWS Amplify Gen 3**. One deployment serves both hackathons: Burn The Chat (needs OpenUI) and AWS "Amplify Your Ideas" (needs Amplify, built with the Agent Toolkit's Amplify skill).
✅ = verified against the official AWS / OpenUI / Composio docs on 2026-12-10 · ⚠️ = confirm before relying on it.

> **Prerequisite for any coding: task T-00.** The AWS Agent Toolkit **Amplify skill (`aws-amplify`) must be installed in the coding agent and used to build the app**. That is a hackathon requirement, and we need proof of it. The skill is also the authoritative, current reference for every `aws amplifygen3` command. When this guide and the skill disagree, **the skill wins**. See `12-owner-setup-checklist.md`.

## 0. Platform facts that shape the design (✅)

| Fact | Consequence |
|---|---|
| AWS recommends **Amplify Gen 3** (`aws amplifygen3`, part of AWS CLI v2) for new web apps. The project file is `amplify.jsonc`. **Never mix it with Gen 2** (`npx ampx`, `amplify/backend.ts`). | Use Gen 3 only. |
| Next.js adapter: **15.5.15+ or 16.x, with 16.2+ recommended**. Server code runs on **Node.js 24**. | Pin `next@^16.2`. Composio needs Node ≥ 22.22.3, which Node 24 satisfies. Use Node 24 locally too. |
| Response streaming works for Next.js. Responses have no size cap. | OpenUI card streaming works. |
| **Function timeout is 60 s.** Middleware is cut off at about 10 s. | Card renders time out at 12 s with a template fallback. Sync runs in chunks, or asynchronously. No slow calls in middleware. |
| Gen 3 backend = **managed Postgres** (SQL migrations, **RLS on by default**), **sign-in** (email/password, magic link, social providers including Google and GitHub, hosted pages), Data API, and the SDKs `@aws-amplifygen3/backend-client-js` and `@aws-amplifygen3/db-js`. | It replaces Neon + Better Auth. Drizzle works on top of `db-js`. |
| **No cron, no separate serverless functions, no WebSockets** in Gen 3. | Sync on demand (on open, and on Refresh). Composio webhooks go to a Next.js route handler. Optional scheduled sync from an external cron (GitHub Actions) calling a protected route. |
| Secrets: `aws amplifygen3 var set KEY --secret` (piped on stdin). They take effect on the next deploy, and only server code can read them. | Never put a secret in `NEXT_PUBLIC_*`. |
| **Bedrock integration:** `aws amplifygen3 integration connect bedrock`, with AI SDK 7 + `@ai-sdk/amazon-bedrock`. | Classification and drafts run on Bedrock (an AWS service, which scores well with judges). OpenUI card rendering stays on the OpenUI gateway (it repairs streamed OpenUI Lang). |
| Free **Basic plan** ($0): 25 apps, 2 backends, 5 vCPU-hrs + 400 GB-hrs hosting compute, 100 BCU-hrs per backend, 1 GB DB, 100 GB transfer, 1M requests. Exceeding a limit **pauses** that resource until next month. On the free plan **an unused backend is paused**. | Keep the demo light. Before and during judging, check `aws amplifygen3 backend info`, and run `backend resume` if needed (see §11). |
| The local stack needs **Docker** (or Finch). | The owner installs Docker Desktop. |

## 1. Scaffold (✅ commands from the aws-amplify skill)

```bash
# Node 24, AWS CLI v2 latest, Docker running, AWS credentials (aws login)
aws amplifygen3 app list                         # verifies credentials
npx create-next-app@latest actionbox-app --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --no-cache-components
cd actionbox-app
npm install next@^16.2
aws amplifygen3 create --name actionbox          # detects Next.js, writes amplify.jsonc (deploy.build = npx @aws-amplifygen3/adapter-nextjs), creates preview + production
aws amplifygen3 local backend add                # per aws-amplify skill (backend-add.md / backend-local-setup.md): the app already has amplify.jsonc, so this adds "backend": {}, migrations/, .secrets/ and the client SDKs (backend-client-js, auth-js, postgrest-js, db-js). `local init --type fullstack` is for a folder without amplify.jsonc.
aws amplifygen3 local run                        # starts the local Postgres + auth stack and the Next dev server
```
Then add the app dependencies:
```bash
npm add @composio/core @openuidev/react-lang @openuidev/lang-core @openuidev/react-ui \
  ai @ai-sdk/openai @ai-sdk/amazon-bedrock @aws-sdk/credential-providers zod \
  @tanstack/react-query @tanstack/react-query-persist-client @tanstack/query-async-storage-persister idb-keyval \
  @tanstack/react-form @tanstack/react-virtual drizzle-orm pg @serwist/next
npm add -D drizzle-kit serwist @types/pg
npx @openuidev/cli@latest generate-api-key       # THESYS_API_KEY ✅
```
Put the app code at the repo root next to `docs/` and `design/` (done in T-01: scaffolded in a temp folder, then moved to the root), and keep `AGENTS.md` up to date with that choice. `next.config` needs no Amplify changes, because `create` sets `deploy.build` to `npx @aws-amplifygen3/adapter-nextjs` ✅.

## 2. Configuration

### `amplify.jsonc` (auth block)
```jsonc
{
  "name": "actionbox",
  "backend": {
    "auth": {
      "appName": "Actionbox",
      "emailAndPassword": { "enabled": true },          // keep: a block replaces the defaults whole ✅
      "socialProviders": {
        "google": { "clientId": "<id>.apps.googleusercontent.com", "clientSecret": "${env:GOOGLE_CLIENT_SECRET}" }
      },
      "trustedOrigins": ["http://localhost:3000"]
    }
  }
  // deploy block is written by `aws amplifygen3 create`
}
```
JSONC means no trailing commas ✅. Magic link is optional (see the skill's `backend-auth-signin.md`).

### Variables and secrets (✅)
```bash
printf %s "$THESYS_API_KEY"    | aws amplifygen3 var set THESYS_API_KEY --secret -e preview -e production
printf %s "$COMPOSIO_API_KEY"  | aws amplifygen3 var set COMPOSIO_API_KEY --secret -e preview -e production
printf %s "$COMPOSIO_WEBHOOK_SECRET" | aws amplifygen3 var set COMPOSIO_WEBHOOK_SECRET --secret -e preview -e production
printf %s "$CRON_SECRET"       | aws amplifygen3 var set CRON_SECRET --secret -e preview -e production
printf %s "$GOOGLE_CLIENT_SECRET" | aws amplifygen3 var set GOOGLE_CLIENT_SECRET --secret --scope BACKEND -e preview -e production
aws amplifygen3 var set OPENUI_MODEL google/gemini-3.6-flash-free -e preview -e production
aws amplifygen3 integration connect bedrock --name actionbox_ai --env preview --env production   # adds BEDROCK_REGION (+ BEDROCK_MODEL_ID with --arn) ✅
aws amplifygen3 var set AI_MODEL_ID us.amazon.nova-micro-v1:0 -e preview -e production           # or a Claude Haiku inference profile id
```
Locally: `.env.local` (gitignored) with the same keys. `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` are injected by `local run` and by deployments. The publishable key is the **only** value the browser gets (`NEXT_PUBLIC_` inline at build, ✅ per the skill).

## 3. Folder structure

```
amplify.jsonc
migrations/                         # <14-digit-ts>_<name>.sql, created by `aws amplifygen3 local migration create`
src/
  app/
    (marketing)/page.tsx            # landing (port design/canvas/project/Main.dc.html)
    (app)/inbox/page.tsx            # dashboard (port Dashboard.dc.html)
    (app)/connections  (app)/onboarding  (app)/activity  (app)/ask
    login/page.tsx + actions.ts     # Amplify sign-in (email/password, Google)
    demo/route.ts                   # demo cookie → /inbox
    api/connect/route.ts            # POST {toolkit} → {redirectUrl}
    api/connections/route.ts        # GET list, DELETE {toolkit}
    api/sync/route.ts               # POST → fetch + classify + upsert (chunked, < 60 s)
    api/cron/sync/route.ts          # POST, header x-cron-secret → sync all stale users (called by GitHub Actions)
    api/items/route.ts              # GET feed; PATCH snooze/dismiss/done
    api/cards/[id]/route.ts         # GET → streamed OpenUI Lang (cached)
    api/actions/route.ts            # POST CardAction → Composio execute
    api/ask/route.ts                # POST {q} → streamed OpenUI Lang (read-only)
    api/webhooks/composio/route.ts  # Composio triggers (stretch)
    manifest.ts  sw.ts
  components/ui/*  components/action-card.tsx
  openui/*                          # doc 08
  server/
    auth.ts                         # createServerAuth helper → current user
    db.ts                           # db-js connector + drizzle
    schema.ts                       # drizzle table definitions (mirror of migrations)
    composio.ts  adapters/{gmail,github,calendar}.ts
    llm.ts                          # OpenUI gateway (render) + Bedrock (classify, drafts)
    classify.ts  render-card.ts  actions.ts  demo/seed.ts
  lib/schemas.ts  lib/query.ts
.github/workflows/cron-sync.yml     # optional scheduled sync + keep-warm
```

## 4. Database: SQL migrations + RLS (✅ rules from the skill)

- Create each change with `aws amplifygen3 local migration create --description "<what>"`, write the SQL, then `aws amplifygen3 local migration apply`. **Never edit an applied migration.** Never use `drizzle-kit push`/`migrate`: Drizzle may *generate* SQL, which you paste into a migration file.
- Tables go in `public`. Each table's migration also **grants it, enables RLS and adds policies** using `(select auth.uid())`. Never disable RLS or use `USING (true)` on private data.
- Server code uses `@aws-amplifygen3/db-js`, which RLS does not filter, so **every server query must filter by `user_id` itself**.
- **Corrections from the aws-amplify skill (applied in `migrations/20261210101901_core_tables.sql`):** owner columns are `text` (`auth.uid()` returns text) with `default auth.uid() references auth."user"(id) on delete cascade`, not `uuid`; grants go to `authenticated` only for what a policy covers; the connector call is `createDatabaseConnector().pgConfig()` (confirmed). The SQL below is the original sketch.

```sql
-- migrations/2026121100000_core_tables.sql
create table public.connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null, toolkit text not null, composio_account_id text,
  status text not null default 'initiated', last_sync_at timestamptz, created_at timestamptz default now(),
  unique (user_id, toolkit)
);
create table public.action_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null, source text not null, external_id text not null, type text not null,
  title text not null, summary text not null, why text, priority text not null, due_at timestamptz,
  url text not null, meta jsonb not null default '{}', status text not null default 'open',
  snoozed_until timestamptz, version int not null default 1, content_hash text,
  created_at timestamptz default now(), updated_at timestamptz default now(),
  unique (user_id, source, external_id)
);
create table public.card_cache (item_id uuid not null, version int not null, openui_lang text not null, model text,
  created_at timestamptz default now(), primary key (item_id, version));
create table public.action_log (id uuid primary key default gen_random_uuid(), user_id uuid not null, item_id uuid,
  action text not null, args jsonb, result jsonb, ok boolean not null, idempotency_key text unique, created_at timestamptz default now());

alter table public.connections enable row level security;
alter table public.action_items enable row level security;
alter table public.card_cache enable row level security;
alter table public.action_log enable row level security;
-- ⚠️ Confirm the exact grant role names with the skill's backend-auth-grants-rls.md before applying.
grant select, insert, update, delete on public.connections, public.action_items to authenticated;
create policy own_connections on public.connections for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_items on public.action_items for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- card_cache and action_log: server-only (no client grants).
```

```ts
// src/server/db.ts ✅ pattern from backend-database-orm.md
import { createDatabaseConnector } from "@aws-amplifygen3/db-js";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
let _db: ReturnType<typeof drizzle> | null = null;
export async function db() {
  if (_db) return _db;
  const connector = createDatabaseConnector();
  const pool = new Pool(await connector.pgConfig());   // ⚠️ confirm the method name in the skill (pgConfig / pool helper)
  return (_db = drizzle({ client: pool }));
}
```
Types: `aws amplifygen3 local gen-types`, or keep `src/server/schema.ts` (Drizzle) in sync by hand.

## 5. Auth (✅ patterns from backend-sdk-server.md)

- The sign-in page posts to the backend's `/auth/sign-in/email` from a server action and copies the `…amplifygen3.session_token` cookie (decoded, HttpOnly, `SameSite=Lax`, `Secure` for `__Host-`) onto the response. The skill has the full snippet.
- Google: `auth.signIn.social({ provider: "google", callbackURL })`. The redirect URI to register with Google is `<backend endpoint>/auth/callback/google`.
- Server code reads the user with `createServerAuth(...).getUser()`, which returns `{ data: { user } }`. No user means redirect to `/login`.
- **Composio `user_id` = the Amplify user id** (stable, never the email ✅).

## 6. Zod schemas
`src/lib/schemas.ts`:

```ts
export const Source = z.enum(["gmail", "github", "googlecalendar"]);
export const ActionType = z.enum(["reply_needed", "review_requested", "issue_assigned", "meeting_invite", "calendar_conflict", "follow_up"]);
export const Priority = z.enum(["urgent", "high", "normal", "low"]);
export const RawEvent = z.object({ source: Source, externalId: z.string(), title: z.string(), body: z.string().max(4000), url: z.string().url(), people: z.array(z.string()), at: z.string(), meta: z.record(z.string(), z.unknown()) });
export const Classified = z.object({ isAction: z.boolean(), type: ActionType.nullable(), title: z.string().max(120), summary: z.string().max(200), why: z.string().max(160), priority: Priority, dueAt: z.string().nullable() });
const id = z.string().uuid();
export const CardAction = z.discriminatedUnion("type", [
  z.object({ type: z.literal("SendReply"), params: z.object({ itemId: id, threadId: z.string(), body: z.string().min(1), tone: z.string().optional() }) }),
  z.object({ type: z.literal("ArchiveEmail"), params: z.object({ itemId: id, messageId: z.string() }) }),
  z.object({ type: z.literal("ApprovePR"), params: z.object({ itemId: id, owner: z.string(), repo: z.string(), number: z.number(), comment: z.string().optional() }) }),
  z.object({ type: z.literal("RequestChanges"), params: z.object({ itemId: id, owner: z.string(), repo: z.string(), number: z.number(), comment: z.string().min(1) }) }),
  z.object({ type: z.literal("CommentIssue"), params: z.object({ itemId: id, owner: z.string(), repo: z.string(), number: z.number(), comment: z.string().min(1) }) }),
  z.object({ type: z.literal("CloseIssue"), params: z.object({ itemId: id, owner: z.string(), repo: z.string(), number: z.number() }) }),
  z.object({ type: z.literal("RSVP"), params: z.object({ itemId: id, eventId: z.string(), response: z.enum(["accepted", "declined", "tentative"]) }) }),
  z.object({ type: z.literal("MoveEvent"), params: z.object({ itemId: id, eventId: z.string(), start: z.string(), end: z.string() }) }),
  z.object({ type: z.literal("SendNudge"), params: z.object({ itemId: id, threadId: z.string(), body: z.string().min(1) }) }),
  z.object({ type: z.literal("Snooze"), params: z.object({ itemId: id, until: z.string() }) }),
  z.object({ type: z.literal("Dismiss"), params: z.object({ itemId: id }) }),
  z.object({ type: z.literal("MarkDone"), params: z.object({ itemId: id }) }),
]);
export const ActionRequest = z.object({ action: CardAction, confirmed: z.boolean(), idempotencyKey: z.string().min(8) });
```

## 7. Composio (✅)

```ts
// src/server/composio.ts
import { Composio } from "@composio/core";
export const composio = new Composio();   // COMPOSIO_API_KEY
export const sessionFor = (userId: string) =>
  composio.create(userId, { manageConnections: { callbackUrl: `${process.env.APP_URL}/connections` } });

// POST /api/connect
const req = await (await sessionFor(user.id)).authorize(toolkit);   // gmail | github | googlecalendar
return Response.json({ redirectUrl: req.redirectUrl });

// tools
await session.execute("GMAIL_FETCH_EMAILS", { query: "is:unread in:inbox newer_than:7d", max_results: 25 });
```
- Statuses are `initiated` → `active` / `failed`. Re-check after the redirect ✅.
- ⚠️ Confirm slugs and arguments in https://docs.composio.dev/toolkits. Verified: `GMAIL_FETCH_EMAILS`, `GMAIL_CREATE_EMAIL_DRAFT`, `GMAIL_ADD_LABEL_TO_EMAIL`, `GMAIL_BATCH_MODIFY_MESSAGES`, `GOOGLECALENDAR_CREATE_EVENT`. Likely: `GMAIL_REPLY_TO_THREAD`, `GMAIL_FETCH_MESSAGE_BY_THREAD_ID`, `GOOGLECALENDAR_EVENTS_LIST`, `GOOGLECALENDAR_FIND_FREE_SLOTS`, `GOOGLECALENDAR_PATCH_EVENT` (`rsvp_response`). GitHub: unverified.
- **Triggers (stretch):** `composio.triggers.create(userId, "GMAIL_NEW_GMAIL_MESSAGE", {...})`, `composio.triggers.setWebhookSubscription({ webhookUrl: <production URL>/api/webhooks/composio })`. The handler runs `composio.triggers.parse(req, { verifySecret })` and **answers 2xx within 3 s**, using Next's `after()` for the classify work.
- Logos: `https://logos.composio.dev/api/{toolkit}` ✅.

## 8. LLM: OpenUI gateway (render, classify, drafts) + Bedrock (selectable)

Classification and drafts run on the **OpenUI gateway** by default. **Bedrock stays connected** (`actionbox_ai` integration, Nova Micro) and is selected with `AI_PROVIDER=bedrock` (for the AWS submission).

```ts
// src/server/llm.ts
export const openui = createOpenAI({ baseURL: "https://api.thesys.dev/v1", apiKey: process.env.THESYS_API_KEY });   // ✅ OpenUI AI SDK guide
// AI_PROVIDER = "openui" | "bedrock". Unset: openui when THESYS_API_KEY is set, else bedrock when BEDROCK_REGION is injected.
// Bedrock: createAmazonBedrock({ region: BEDROCK_REGION, credentialProvider: fromNodeProviderChain() }) ✅ aws-amplify skill
export function fastModel(): { model; provider: "openui" | "bedrock" } | null;
export async function generateObject({ fm, schema, instructions, prompt, maxOutputTokens, abortSignal });
```
- `AI_PROVIDER` is a plain variable: `aws amplifygen3 var set AI_PROVIDER openui -e preview -e production` (and in `.env.local`). Switch to Bedrock with `var set AI_PROVIDER bedrock` plus a redeploy. There is no Bedrock API key path: `BEDROCK_API_KEY` belonged to another account and was removed.
- **Structured output:** the gateway ignores OpenAI `json_schema` `response_format` and answers in prose, so `generateObject` puts the Zod schema's JSON Schema in the instructions, extracts the JSON and Zod-parses it. On Bedrock it uses `generateText` + `Output.object` (with the same lenient parse if the object fails). Verified 2026-12-10: 3 synthetic events classified in ~2.4 s, drafts in ~2 s on `google/gemini-3.6-flash-free`.
- **Classify** (batch of 10–20) via `generateObject`. AI SDK 7 names: `instructions` (not `system`) and `maxOutputTokens` ✅. Event bodies go inside `<event>` tags, labelled as untrusted data. Deterministic rules (invites, bulk mail) skip the model; any model failure falls back to the heuristic.
- **Draft replies** (concise / friendly / decline): `generateObject` on `fastModel`, canned replies on failure.
- **Render a card:** `streamText({ model: openui.chat(process.env.OPENUI_MODEL!), instructions: generateSystemPrompt({ cloud: true, library }) + RULES, prompt, abortSignal: AbortSignal.timeout(12_000), onFinish: cache })`, then `toTextStreamResponse()`. The client accumulates chunks and passes them to `<Renderer>`. On failure it falls back to `templates[type](item)`.
- **Ask:** the same as render, with read-only context.
- `/api/ai/ping` (signed in only) reports `{provider, setting, model}`. Bedrock routes are public URLs, so require sign-in on them.

## 9. Actions endpoint
Same contract as before: parse `ActionRequest`, check idempotency, load the item **for this user**, check that its IDs match the stored `meta`, require `confirmed` for outbound actions, run the executor (or simulate it in demo mode), log the action, update the item. Client: TanStack `useMutation` with an optimistic remove and a rollback toast.

## 10. Sync without cron
1. `POST /api/sync` runs when the inbox opens if `last_sync_at` is more than 5 minutes old, and on Refresh.
2. Process one toolkit per request, and keep each request under 60 s (the client calls it once per toolkit, in sequence, showing progress).
3. Adapter returns `RawEvent[]` → skip any unchanged `content_hash` → Bedrock classify → upsert → auto-close resolved items → pre-render the top 5 cards.
4. Optional `.github/workflows/cron-sync.yml` every 30 min: `curl -X POST -H "x-cron-secret: $CRON_SECRET" $APP_URL/api/cron/sync`. This also keeps the backend warm during judging (see §11).

## 11. Deploy and operate (✅)
```bash
npm run build                                   # optional local check
aws amplifygen3 deploy                          # → preview URL (applies migrations + backend.auth)
aws amplifygen3 deploy -e production            # ONLY after the owner says yes
aws amplifygen3 app edit --git . --git-branch main   # auto-deploy: main → production, other branches → preview
aws amplifygen3 backend info                    # check the backend isn't paused; `backend resume` if it is
aws amplifygen3 logs get --follow --timeout 10m # debugging
```
- The CLI prints the URLs. **Never construct them** ✅.
- Schema reaches production only after a checked `preview` deploy. A web rollback does not roll back the database ✅.
- Before judging (Jan 15 – Feb 22): confirm that production is live, that the backend is resumed, and that the demo mode link works.

## 12. PWA
`app/manifest.ts` (standalone, `#ebe9e9`, icons from `design/assets/actionbox-mark.svg`), Serwist service worker (shell precache, network-first `/api/*`), TanStack Query persisted to IndexedDB. There is no headers setting in `amplify.jsonc`, so headers come from the app ✅.

**CSP (nonce-based) ✅.** `src/proxy.ts` (Next 16's middleware) makes a fresh 16-byte nonce per page request and sends `script-src 'self' 'nonce-<n>' 'strict-dynamic'` (no `'unsafe-inline'`; `'unsafe-eval'` only under `next dev`). It also sets the policy and `x-nonce` on the request, so Next puts the nonce on its own framework scripts; the root layout reads `(await headers()).get("x-nonce")` for the theme-before-paint `<script>`. The rest: `style-src 'self' 'unsafe-inline'` (inline style attributes), `img-src` adds `data: blob: https://logos.composio.dev`, `connect-src 'self' <AMPLIFY_BACKEND_URL origin> https://logos.composio.dev`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri`/`form-action`/`worker-src`/`manifest-src 'self'`, `upgrade-insecure-requests` (left out on plain-http localhost). The matcher skips `api/`, `_next/static`, `_next/image`, `icons/`, `sw.js`, the manifest, public files and router prefetches; the proxy does no network or DB calls (10 s limit). HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy` and `Permissions-Policy` stay in `next.config.ts` `headers()`. Cost: every page is now dynamic (`/`, `/offline`, `/_not-found`, `/dev/*` were static). Never add inline event handlers (`onclick=`) or `javascript:` URLs, including in the ported landing markup; wire behaviour in a client component (`burn-toggle.tsx`). Check: `npm run test:csp -- <url> [--mobile]` (`--dev` against `next dev`). Experimental SRI (`experimental.sri`, hash-based) could keep `/` and `/offline` static, but it is experimental and the signed-in pages are dynamic anyway and still need the nonce for Next's inline scripts, so it is not used.

## 13. Demo mode
`/demo` sets the `ab_demo=1` cookie. `server/demo/seed.ts` holds the 7 items from `Dashboard.dc.html`, with pre-rendered OpenUI Lang, and actions succeed after 600 ms. It needs no Composio or LLM calls, so it stays cheap on the free plan and always works for judges.

## 14. Testing
Unit tests for the Zod schemas, `assertIdsMatch`, templates and classify fixtures. Run `aws amplifygen3 local db lint` to audit the RLS policies. Integration: connect Gmail → sync → card → reply to yourself. E2E (Playwright): the demo flow. Lighthouse: PWA installable, accessibility ≥ 95.
