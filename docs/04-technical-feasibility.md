# 04: Technical feasibility

> **Update 2026-12-10:** the stack is now **Amplify Gen 3-first** (hosting + managed Postgres with RLS + built-in sign-in + Bedrock), replacing Vercel, Neon and Better Auth, so the project can also enter AWS Amplify Your Ideas. The tables below are the original analysis. The current architecture is in `09-implementation-guide.md`, and the decisions in `PROGRESS.md` (D5, D7, D13).

## Verdict

**Feasible in about 10 days for a solo or small team.** Every layer has a TypeScript SDK that works with Next.js App Router. The hardest parts are the glue between LLM output, OpenUI actions and Composio execution, plus OAuth friction. None of it needs new research.

## Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router)**, TypeScript, Node 22.22.3+ | Composio's TS SDK is ESM-only and needs Node ≥ 22.22.3 |
| Generative UI | **OpenUI**: `@openuidev/react-lang` (`createLibrary`, `Renderer`), `@openuidev/lang-core` (`generateSystemPrompt`), optionally `@openuidev/react-ui` | Mandatory for the hackathon. It renders action cards while streaming. |
| LLM | OpenUI/Thesys gateway (`https://api.thesys.dev/v1`, OpenAI-compatible) for rendering. A small, cheap model for classification. Nebius Token Factory credits as an option. | The gateway repairs invalid OpenUI Lang mid-stream. Free plan: 3,000 calls/month. |
| Integrations | **Composio**: `@composio/core`, optionally `@composio/vercel` | Managed OAuth, 1,500+ toolkits, tool execution, triggers |
| Data fetching | **TanStack Query** | Feed cache, optimistic updates, background refetch, persisted cache for offline |
| Lists / forms | **TanStack Virtual** (long feed), **TanStack Form** (settings, draft editing) | Stays within the requested TanStack ecosystem |
| Validation | **Zod** | OpenUI component props, the `ActionItem` schema, LLM structured output, server action inputs, env vars |
| Styling | **Tailwind CSS v4** (+ shadcn/ui-style primitives) | Fast polish |
| DB | Postgres (e.g. Neon via the Vercel Marketplace) + Drizzle ORM | Users, connections, action items, card cache |
| Auth | Better Auth or Auth.js (Google + magic link) | Stable user ID → Composio `user_id` |
| PWA | `app/manifest.ts` + Serwist (service worker) | Installable, offline shell, Web Push later |
| Hosting | Vercel (Fluid Compute, Node runtime) | Streaming route handlers work on Node. No Edge needed. |
| Background work | Route handler webhook for Composio triggers. Vercel Schedules or Queues for periodic sync (stretch). | |

## Architecture

```
 ┌──────────────── PWA (Next.js client) ──────────────────┐
 │ Inbox feed (TanStack Query/Virtual)                     │
 │  └─ ActionCard → <Renderer response library onAction>   │
 │ Ask bar → <Renderer> (full-screen OpenUI answer)        │
 │ Service worker (offline shell, cached feed)             │
 └──────────────┬───────────────────────▲──────────────────┘
                │ server actions / fetch │ streamed OpenUI Lang
 ┌──────────────▼───────────────────────┴──────────────────┐
 │ Next.js server (Node, Vercel Functions)                  │
 │  /api/connect      → composio session.authorize(toolkit) │
 │  /api/sync         → fetch items via Composio tools      │
 │                     → LLM classify → Zod → DB            │
 │  /api/cards/[id]   → generateSystemPrompt(library)       │
 │                     → gateway stream → client            │
 │  /api/actions      → validate (Zod) → session.execute()  │
 │  /api/webhooks/composio → verify → new item → classify   │
 └───────┬───────────────────┬─────────────────┬───────────┘
         │                   │                 │
   Composio API        OpenUI/Thesys        Postgres
 (OAuth, tools,        gateway (LLM)      (Drizzle)
  triggers)
```

## Key flows

### 1. Connect an app
1. The user clicks "Connect Gmail".
2. Server: `const session = await composio.create(user.id, { manageConnections: { callbackUrl: APP_URL + "/connections" } })`, then `session.authorize("gmail")` returns a `redirectUrl`.
3. The user finishes OAuth on Composio's hosted page and is redirected back. The server re-checks the connection status (`initiated` → `active`) and stores the connection row.

### 2. Sync and extract
1. For each active toolkit, call read tools through `session.execute(slug, args)`: list unread or important threads, PRs with review requested, upcoming events.
2. Normalize each to `RawEvent { source, externalId, title, body, url, people, timestamps }`.
3. Classify in batches with a cheap LLM using Zod structured output to get `ActionItem` (or `null` when no action is needed).
4. Upsert into `action_items`, deduplicated on `(user_id, source, external_id)`.

### 3. Render a card (OpenUI)
1. The client mounts `ActionCard` for an item, which fetches `/api/cards/:id` (streaming).
2. Server: `generateSystemPrompt({ cloud: true, library })`, plus the item JSON and instructions ("Build the best interface for resolving this item using only library components; every button must use an action from this list: …").
3. Stream the gateway response to the client. The client accumulates the text and re-renders `<Renderer response={text} isStreaming library onAction />`.
4. Cache the final OpenUI Lang in `card_cache` keyed by `(item_id, item_version)`, so re-opening is instant and costs no tokens.

### 4. Act in place
1. A card button carries a structured action (e.g. `send_reply{threadId, body}`).
2. `onAction` → TanStack Query mutation → `/api/actions` (a server action).
3. The server validates with an **allow-listed Zod discriminated union** of actions (never execute arbitrary LLM-chosen tools), maps it to a Composio tool slug, and calls `session.execute`.
4. Optimistic UI: the item moves to Done, with a rollback and toast on failure.

### 5. Ask bar (burn-the-chat showcase)
A natural-language query goes to the LLM with read-only Composio tools plus the user's action items as context, and the response is **OpenUI Lang only** (tables, charts, card groups). Runs through the same `<Renderer>`.

## Data model (Drizzle, initial)

```ts
users            (id, email, name, created_at)
connections      (id, user_id, toolkit, composio_account_id, status, created_at)
raw_events       (id, user_id, source, external_id, payload jsonb, received_at)
action_items     (id, user_id, source, external_id, type, title, summary,
                  priority, due_at, status[open|snoozed|done|dismissed],
                  snoozed_until, url, meta jsonb, version, created_at, updated_at)
card_cache       (item_id, version, openui_lang text, model, created_at)
action_log       (id, user_id, item_id, action, args jsonb, result jsonb, ok, created_at)
```

## Zod schemas (core)

```ts
export const ActionType = z.enum([
  "reply_needed", "review_requested", "issue_assigned",
  "meeting_invite", "calendar_conflict", "follow_up",
]);

export const ActionItem = z.object({
  type: ActionType,
  title: z.string().max(120),
  summary: z.string().max(280),
  priority: z.enum(["urgent", "high", "normal", "low"]),
  dueAt: z.string().datetime().nullable(),
  source: z.enum(["gmail", "github", "googlecalendar", "slack"]),
  externalId: z.string(),
  url: z.string().url(),
});

export const CardAction = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("send_reply"), threadId: z.string(), body: z.string().min(1) }),
  z.object({ kind: z.literal("approve_pr"), repo: z.string(), number: z.number(), comment: z.string().optional() }),
  z.object({ kind: z.literal("rsvp"), eventId: z.string(), response: z.enum(["accepted", "declined", "tentative"]) }),
  z.object({ kind: z.literal("snooze"), itemId: z.string(), until: z.string().datetime() }),
  // ...
]);
```

## Folder structure (proposed)

```
actionbox/
  docs/                      ← these plans
  src/
    app/
      (auth)/login/
      inbox/  connections/  ask/  settings/
      api/cards/[id]/route.ts
      api/sync/route.ts
      api/webhooks/composio/route.ts
      manifest.ts
    components/ui/           ← Tailwind primitives
    openui/
      library.tsx            ← createLibrary({ root, components })
      components/            ← PRSummary, DraftEditor, SlotPicker…
      openui.spec.json       ← generated by @openuidev/cli
    server/
      composio.ts            ← client + toolkit adapters (gmail/github/calendar)
      llm.ts                 ← gateway client, prompts
      actions.ts             ← CardAction → Composio executor
      db/schema.ts
    lib/schemas.ts           ← Zod
    sw.ts                    ← Serwist service worker
```

## Environment variables

```
THESYS_API_KEY=           # OpenUI gateway (npx @openuidev/cli generate-api-key)
COMPOSIO_API_KEY=         # Composio project key
COMPOSIO_WEBHOOK_SECRET=  # trigger signature verification (stretch)
DATABASE_URL=
AUTH_SECRET=
APP_URL=
```

## PWA specifics

- `app/manifest.ts` with name, icons (192/512, maskable), `display: standalone`, theme color.
- Serwist service worker: precache the app shell, network-first for `/api/*`, cache the last feed for offline viewing. Queue outgoing actions offline with Background Sync (stretch).
- TanStack Query `persistQueryClient` to IndexedDB for instant cold start.
- Web Push (stretch): VAPID keys, push on urgent items from the webhook handler.
- Mobile UX: swipe gestures, safe-area insets, a large tap target bar.

## Risks & mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| ~~OpenUI `onAction` payload shape~~ **Resolved 2026-12-10** | n/a | `defineAction` gives typed custom actions. `onAction` receives `{type, params, humanFriendlyMessage, formState, formName}`. See doc 08. |
| LLM latency (2–6 s per card) | Feels slow | Stream with skeletons. Pre-render the top N cards after sync. Cache the OpenUI Lang. Use a deterministic **template fallback** card when the LLM fails. |
| LLM cost / gateway free tier (3,000 calls/mo) | Runs out during the demo or voting | Cache aggressively. Classification uses batches, so 1 call covers many items. Use $100 OpenUI credits for the first 150 builds and Nebius credits. |
| Google OAuth unverified-app warning | Voters can't connect Gmail | Composio-managed auth. Demo mode with seeded data. Show the real flow in the video. |
| Composio Node ≥ 22.22.3, ESM-only | Build errors | Pin `engines.node`. Vercel defaults to Node 26 LTS. |
| Composio tool slug or argument mismatch | Broken actions | Thin adapter per toolkit, with Zod-validated results and a day-2 smoke test of each tool used |
| Trigger/webhook setup time | Not live in time | Stretch only. Polling on refresh is enough for the MVP. |
| LLM picks an unsafe action | Sends wrong email | Allow-listed `CardAction` union, an explicit confirm step for outbound sends, and an action log |
| Prompt injection from email content | Data exfiltration or a bad action | Treat item bodies as data in the prompt. Actions need a user click. Read-only tools for the Ask bar. |
| Privacy | Trust | Store only summaries plus IDs. Raw bodies are fetched on demand. "Delete my data" button. |

## Open questions: status (2026-12-10)

1. ✅ `onAction` signature and custom actions: resolved (doc 08).
2. ✅ Non-gateway LLMs: OpenUI supports direct providers with Autofix, but the gateway stays the default (it repairs streamed output, and the free plan gives 3,000 calls/month).
3. ✅ Composio free plan: 10,000 tool calls/month. Trigger code is verified (doc 09 §6).
4. ⚠️ Tool slugs: the Gmail and Calendar ones are mostly verified, and the GitHub ones are **not**. Confirm them in backlog task T-06 (see PROGRESS §3).

Implementation detail now lives in `09-implementation-guide.md`, and the live status in `PROGRESS.md`.
