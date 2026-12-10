// Read-only: does the invite's event show up in Calendar? Decodes eid from the invite email,
// then lists events with and without showHiddenInvitations. Prints titles/statuses only.
// Usage: node scripts/debug-calendar.mjs <amplify-user-id>
import { readFileSync } from "node:fs";
import { Composio } from "@composio/core";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const userId = process.argv[2];
const c = new Composio({ apiKey: env.COMPOSIO_API_KEY });
const run = async (slug, args) => {
  const r = await c.tools.execute(slug, { userId, arguments: args, dangerouslySkipVersionCheck: true });
  if (!r.successful) throw new Error(String(r.error ?? "failed").slice(0, 200));
  return r.data;
};

const g = await run("GMAIL_FETCH_EMAILS", { user_id: "me", query: "in:inbox subject:Invitation newer_than:7d", max_results: 3 });
let eventId = "";
for (const m of g.messages ?? []) {
  const eid = String(m.messageText ?? "").match(/[?&]eid=([A-Za-z0-9_-]+)/)?.[1];
  if (!eid) continue;
  const dec = Buffer.from(eid, "base64url").toString("utf8");
  eventId = dec.split(" ")[0];
  console.log(`invite "${String(m.subject).replace(/\([^)]*@[^)]*\)/g, "(…)").slice(0, 60)}" eid decodes to eventId (len ${eventId.length}) + calendar part present: ${dec.includes(" ")}`);
  break;
}
const now = new Date();
const base = { calendarId: "primary", timeMin: now.toISOString(), timeMax: new Date(now.getTime() + 14 * 864e5).toISOString(), singleEvents: true, orderBy: "startTime", maxResults: 50 };
for (const extra of [{}, { showHiddenInvitations: true }]) {
  try {
    const d = await run("GOOGLECALENDAR_EVENTS_LIST", { ...base, ...extra });
    const items = d.items ?? d.events ?? [];
    console.log(`events list ${JSON.stringify(extra)}: ${items.length} event(s); keys=${Object.keys(d)}`);
    for (const ev of items.slice(0, 5)) {
      const me = (ev.attendees ?? []).find((x) => x.self);
      console.log(`  - ${String(ev.summary ?? "").slice(0, 50)} | ${ev.start?.dateTime ?? ev.start?.date} | myRSVP=${me?.responseStatus ?? "n/a"} | matchesInvite=${ev.id === eventId}`);
    }
  } catch (e) {
    console.log(`events list ${JSON.stringify(extra)}: ERROR ${e.message}`);
  }
}
