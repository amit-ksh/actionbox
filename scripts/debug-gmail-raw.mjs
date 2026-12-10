// Read-only look at the raw Gmail fetch shape for one user: keys, labels, timestamps, attachment
// mime types and subjects. Never prints bodies or addresses.
// Usage: node scripts/debug-gmail-raw.mjs <amplify-user-id> ["gmail query"]
import { readFileSync } from "node:fs";
import { Composio } from "@composio/core";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const [userId, query = "in:inbox newer_than:7d"] = process.argv.slice(2);
const c = new Composio({ apiKey: env.COMPOSIO_API_KEY });
const r = await c.tools.execute("GMAIL_FETCH_EMAILS", {
  userId,
  arguments: { user_id: "me", query, max_results: 10, include_payload: true, verbose: true },
  dangerouslySkipVersionCheck: true,
});
if (!r.successful) throw new Error(r.error ?? "failed");
const msgs = r.data.messages ?? [];
console.log(`data keys: ${Object.keys(r.data)}; ${msgs.length} messages`);
const mimes = (p, acc = []) => {
  if (!p || typeof p !== "object") return acc;
  if (p.mimeType) acc.push(p.mimeType + (p.filename ? `(${p.filename.split(".").pop()})` : ""));
  for (const x of p.parts ?? []) mimes(x, acc);
  return acc;
};
for (const m of msgs) {
  const subject = String(m.subject ?? "").replace(/\([^)]*@[^)]*\)/g, "(…)").slice(0, 80);
  const senderDomain = String(m.sender ?? "").match(/@([^>\s]+)/)?.[1] ?? "?";
  const text = String(m.messageText ?? "");
  console.log(`- ${subject}`);
  console.log(`    keys=${Object.keys(m).join(",")}`);
  console.log(`    ts=${m.messageTimestamp} labels=${(m.labelIds ?? []).join(",")} senderDomain=${senderDomain}`);
  console.log(`    parts=${mimes(m.payload).join(",")} attachments=${(m.attachmentList ?? []).map((a) => a.mimeType ?? a.filename?.split(".").pop()).join(",")}`);
  console.log(`    text: len=${text.length} hasEid=${/[?&]eid=/.test(text)} hasCalLink=${/calendar\.google\.com/.test(text)} unsubscribe=${/unsubscribe/i.test(text)} notifications@=${/notifications?@/i.test(String(m.sender))}`);
}
