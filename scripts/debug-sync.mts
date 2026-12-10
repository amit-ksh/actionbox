// Local repro of one sync for a real user: adapters -> filters -> classifier, printing decisions only.
// Usage (PowerShell):
//   $env:BEDROCK_REGION="us-east-1"; $env:BEDROCK_MODEL_ID="us.amazon.nova-micro-v1:0"; $env:AWS_PROFILE="actionbox"
//   npx tsx --conditions=react-server scripts/debug-sync.mts <amplify-user-id> [gmail,googlecalendar,github]
// Prints source, subject/title, hint and the classifier output. Never prints bodies or addresses.
// Read-only: it calls fetch/list tools only and does not touch the database.
import { readFileSync } from "node:fs";

for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = l.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].trim();
}

const userId = process.argv[2];
if (!userId) throw new Error("usage: debug-sync.mts <user-id> [toolkits]");
const toolkits = (process.argv[3] ?? "gmail,googlecalendar").split(",") as ("gmail" | "github" | "googlecalendar")[];

const { ADAPTERS } = await import("../src/server/adapters");
const { classify } = await import("../src/server/classify");

for (const t of toolkits) {
  let events;
  try {
    events = await ADAPTERS[t](userId);
  } catch (e) {
    console.log(`[${t}] adapter ERROR: ${String((e as Error).message).slice(0, 200)}`);
    continue;
  }
  console.log(`[${t}] adapter returned ${events.length} event(s) (content_hash skip: none locally, preview has 0 rows)`);
  if (!events.length) continue;
  const { results, provider } = await classify(events);
  console.log(`[${t}] classifier provider: ${provider}`);
  events.forEach((e, i) => {
    const r = results[i];
    const meta = e.meta as Record<string, unknown>;
    const inv = e.hint === "meeting_invite" ? ` linkEventId=${meta.inviteEventId ? "yes" : "no"} onCalendar=${meta.eventId ? "yes" : "no"} start=${meta.start ?? "?"}` : "";
    console.log(
      `  - ${e.title.slice(0, 70)} | hint=${e.hint ?? "-"}${meta.bulk ? " bulk" : ""}${inv} -> ${r.isAction ? `ACTION ${r.type} ${r.priority} due=${r.dueAt ?? "-"}` : "dropped"}`,
    );
  });
}
