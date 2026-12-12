# 10: Task backlog (implementation, Amplify Gen 3 first)

Work top to bottom. Tick `[x]` when the acceptance check passes, and add a line to the `PROGRESS.md` change log.
Two deadlines: **Burn The Chat on Dec 20** (submit Dec 19), then **AWS Amplify Your Ideas on Jan 15**. One codebase and one Amplify deployment serve both.
P0 = must, P1 = should, P2 = stretch. References point to the docs holding the detail. **The owner does the steps in `12-owner-setup-checklist.md` first.**

## Phase 0: Foundations (Dec 10–12)
- [x] **T-00 Agent Toolkit + aws-amplify skill** (P0, 15m, *owner + agent*): `aws agent-toolkit list-installed-skills` shows `aws-amplify`, and the agent confirms it can load the skill. Save the screenshot to `docs/proof/`. ✔ Proof exists, and every later Amplify step goes through the skill.
- [x] **T-01 Scaffold on Amplify Gen 3** (P0, 1.5h): `create-next-app` (Next ≥ 16.2, `--no-cache-components`), `aws amplifygen3 create --name actionbox`, `local init --type fullstack` (or `local backend add`), deps (09 §1), `engines.node >= 22.22.3`, Node 24. First `aws amplifygen3 deploy` to **preview**. ✔ The preview URL from the CLI serves the page, and `local run` works.
- [x] **T-02 Design tokens and fonts** (P0, 1h): `@theme` from 07 §1, the dark block, next/font. ✔ The token page shows both themes.
- [x] **T-03 UI components** (P0, 3h): the 07 §3 list. ✔ `/dev/ui` matches the design-system previews.
- [x] **T-04 DB migrations + RLS + sign-in** (P0, 2.5h): migrations from 09 §4 (`local migration create/apply`), grants, RLS and policies, `amplify.jsonc` `backend.auth` (email/password, plus Google if the owner made a client), login page + `createServerAuth` helper, `db-js` + Drizzle. ✔ Sign up, in and out works locally and on preview, and `local db lint` is clean.
- [x] **T-05 Spike: OpenUI** (P0, 2h): library with `ActionButton`, `PRSummary` and one `defineAction`. Stream through the gateway, then `<Renderer>`, then log `onAction`. ✔ A generated button logs `{type:"ApprovePR", params}`.
- [x] **T-06 Spike: Composio** (P0, 2h): connect Gmail via `session.authorize`, run `GMAIL_FETCH_EMAILS`, and **verify the GitHub and Calendar slugs**. Update PROGRESS §3. ✔ Real emails come back, and the slug table is verified.
- [x] **T-07 Secrets + Bedrock integration** (P0, 45m): `var set … --secret` for every key (09 §2), `integration connect bedrock` (**owner approves**), `AI_MODEL_ID`. ✔ A route calling `generateText(fastModel)` works on preview.

## Phase 1: Core loop (Dec 12–15)
- [ ] **T-08 Connections + onboarding pages** (P0, 3h) (06 FR-2). ✔ Three toolkits connect, and their status persists.
- [ ] **T-09 Adapters: fetch** (P0, 4h): Gmail, GitHub and Calendar → `RawEvent[]`. ✔ Fixtures saved.
- [ ] **T-10 Classify (Bedrock) + upsert + auto-close; chunked sync < 60 s** (P0, 3h) (09 §8, §10). ✔ The newsletter is dropped, the review is kept, there are no duplicates, and each request stays under 60 s.
- [ ] **T-11 Inbox page** (P0, 4h): port `Dashboard.dc.html` with real logos and a persisted cache. ✔ Matches the design with real data.
- [x] **T-12 OpenUI library (full)** (P0, 5h) (08 §3–4). ✔ The 6 template cards render.
- [ ] **T-13 Card endpoint** (P0, 3h): stream, cache, 12 s timeout, template fallback. ✔ First chunk under 1.5 s, and a cached reopen under 200 ms on preview.
- [ ] **T-14 Actions endpoint + executors** (P0, 4h) (09 §9). ✔ Reply, PR approval and RSVP all work from Actionbox.
- [x] **T-15 Snooze / dismiss / done + undo** (P0, 2h).

## Phase 2: Showcase (Dec 16–17)
- [x] **T-16 Ask bar** (P0, 3h) (06 FR-8).
- [x] **T-17 Landing page** (P0, 5h): port `Main.dc.html` with every animation. ✔ Respects reduced motion.
- [x] **T-18 Demo mode** (P0, 2h): seeded data, pre-rendered cards, no API calls. ✔ Works with zero keys.
- [x] **T-19 PWA** (P0, 2h): manifest, Serwist, CSP `headers()` (with the backend URL in `connect-src`). ✔ Installable.
- [x] **T-20 Pixel-burn animation + empty state** (P1, 2h).
- [x] **T-21 Keyboard shortcuts** (P1, 1h).

## Phase 3: Ship Burn The Chat (Dec 18–20)
- [x] **T-22 Mobile layout** (P0, 3h): bottom sheet, swipe gestures, safe areas.
- [x] **T-23 Error, loading and empty states** (P0, 2h).
- [x] **T-24 Production deploy** (P0, 1h): `aws amplifygen3 app edit --git . --git-branch main`, then `deploy -e production` (**owner approves**). Use the production URL from the CLI. ✔ Production works, including demo mode. Done Dec 13: deploy ab8qvee79a, https://actionbox.amplify.app; git connection not set up (deploys run from the CLI).
- [x] **T-25 README** (P0, 1h): what it is, the live URL, setup (Amplify Gen 3 commands), architecture diagram, AWS services, OpenUI usage, Agent Toolkit proof links.
- [ ] **T-26a Burn The Chat video** (P0, owner, about 1 min) (05 script).
- [ ] **T-26b Submit Burn The Chat** (P0, owner): Application track, plus a **public X + LinkedIn post tagging @openuidev**. ✔ Accepted.

## Phase 4: AWS hackathon polish (Dec 21 – Jan 15)
- [x] **T-30 Bedrock AI drafts with tones** (P1): draft replies via `generateText(fastModel)` with tone variants, shown in the reply card.
- [ ] **T-31 Keep-warm / scheduled sync** (P1): `.github/workflows/cron-sync.yml` (every 30 min) → `/api/cron/sync` with `CRON_SECRET`. ✔ The backend never pauses during judging.
- [x] **T-32 Architecture diagram** (P0): SVG or PNG for the README and article (Amplify Hosting, Gen 3 Postgres + auth, Bedrock, OpenUI gateway, Composio).
- [ ] **T-33 Tests + error handling pass** (P0): unit tests, Playwright demo flow, `local db lint`, Lighthouse.
- [ ] **T-34 Article (500+ words) + 3-minute video** (P0, owner, with agent drafts) (11 §4–5).
- [ ] **T-35 Submit AWS** (P0, owner): Builder Center submission with the live URL, repo, video, article, proof, and `#workplace-efficiency`. ✔ Submitted before Jan 15, 11:59 PM PST.
- [ ] **T-36 Keep it live until Feb 22** (P0, owner): weekly `aws amplifygen3 backend info`, and check the demo link.

## Stretch
- [ ] **T-26 Composio triggers** (P2): webhook route, `after()` for async work.
- [ ] **T-27 Slack toolkit** (P2).
- [ ] **T-28 Web Push** (P2).
- [ ] **T-29 Settings page** (P2).

**Cut order if behind for Dec 20:** T-21 → T-20 → Ask bar charts → mobile polish beyond basics. **Never cut:** T-00 proof, OpenUI cards, act-in-place for ≥ 2 apps, demo mode, Amplify production deploy, video, social post.
