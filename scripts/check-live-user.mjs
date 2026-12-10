// T-06 check for one real user: connected accounts, then the same reads the sync adapters make.
// Usage: node scripts/check-live-user.mjs <amplify-user-id>   (prints counts and subjects only, no bodies)
import { readFileSync } from "node:fs";
import { Composio } from "@composio/core";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const userId = process.argv[2];
const c = new Composio({ apiKey: env.COMPOSIO_API_KEY });
const run = async (slug, args) => {
  const r = await c.tools.execute(slug, { userId, arguments: args, dangerouslySkipVersionCheck: true });
  if (!r.successful) throw new Error(r.error ?? "failed");
  return r.data;
};

const acc = await c.connectedAccounts.list({ userIds: [userId] });
for (const a of acc.items ?? []) console.log(`account: ${a.toolkit?.slug} ${a.status}`);

try {
  const d = await run("GMAIL_FETCH_EMAILS", { user_id: "me", query: "in:inbox newer_than:2d", max_results: 5 });
  const msgs = d.messages ?? [];
  console.log(`gmail: ${msgs.length} recent inbox messages`);
  for (const m of msgs.slice(0, 5)) console.log(`  - ${String(m.subject ?? m.preview?.subject ?? "(no subject)").slice(0, 70)} | from ${String(m.sender ?? "").replace(/<.*>/, "").trim().slice(0, 30)}`);
} catch (e) { console.log(`gmail: ERROR ${String(e.message).slice(0, 200)}`); }

try {
  const now = new Date();
  const d = await run("GOOGLECALENDAR_EVENTS_LIST", { calendarId: "primary", timeMin: now.toISOString(), timeMax: new Date(now.getTime() + 3 * 864e5).toISOString(), singleEvents: true, orderBy: "startTime", maxResults: 10 });
  const items = d.items ?? d.events ?? [];
  console.log(`calendar: ${items.length} events in the next 3 days`);
  for (const ev of items.slice(0, 5)) {
    const me = (ev.attendees ?? []).find((x) => x.self);
    console.log(`  - ${String(ev.summary ?? "(no title)").slice(0, 50)} | ${ev.start?.dateTime ?? ev.start?.date} | meet: ${Boolean(ev.hangoutLink)} | my RSVP: ${me?.responseStatus ?? (ev.organizer?.self ? "organizer" : "n/a")}`);
  }
} catch (e) { console.log(`calendar: ERROR ${String(e.message).slice(0, 200)}`); }

try {
  const me = await run("GITHUB_GET_THE_AUTHENTICATED_USER", {});
  const login = me.login ?? me.data?.login;
  const s = await run("GITHUB_SEARCH_ISSUES_AND_PULL_REQUESTS", { q: `is:open review-requested:${login}`, per_page: 5 });
  const s2 = await run("GITHUB_SEARCH_ISSUES_AND_PULL_REQUESTS", { q: `is:open is:issue assignee:${login}`, per_page: 5 });
  console.log(`github: @${login}, ${(s.items ?? []).length} PRs awaiting review, ${(s2.items ?? []).length} assigned issues`);
} catch (e) { console.log(`github: ERROR ${String(e.message).slice(0, 200)}`); }
