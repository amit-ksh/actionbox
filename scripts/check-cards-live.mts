// Card check on real data (read-only, no database): adapters -> classifier -> FeedItem -> streamCard.
// Prints per item: time to first chunk, total time, whether it fell back to the template, and the actions used.
// Usage: npx tsx --conditions=react-server scripts/check-cards-live.mts <amplify-user-id> [gmail,googlecalendar,github]
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

for (const l of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const m = l.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].trim();
}
const userId = process.argv[2];
if (!userId) throw new Error("usage: check-cards-live.mts <user-id> [toolkits]");
const toolkits = (process.argv[3] ?? "gmail,googlecalendar,github").split(",") as ("gmail" | "github" | "googlecalendar")[];

const { ADAPTERS } = await import("../src/server/adapters");
const { classify, draftReplies } = await import("../src/server/classify");
const { streamCard, FALLBACK_MARK } = await import("../src/server/render-card");

for (const t of toolkits) {
  const events = await ADAPTERS[t](userId);
  if (!events.length) { console.log(`[${t}] no events`); continue; }
  const { results } = await classify(events);
  for (let i = 0; i < events.length; i++) {
    const e = events[i], c = results[i];
    if (!c.isAction || !c.type) continue;
    const meta: Record<string, unknown> = { ...e.meta };
    if (c.type === "reply_needed") {
      const d0 = Date.now();
      const drafts = await draftReplies({ subject: e.title, from: e.people[0] ?? "", body: e.body });
      console.log(`  drafts: ${drafts ? Object.keys(drafts).join("/") : "none"} in ${Date.now() - d0} ms`);
      if (drafts) meta.drafts = drafts;
    }
    const item = { id: randomUUID(), source: t, type: c.type, title: c.title || e.title, summary: c.summary, why: c.why, priority: c.priority, dueAt: c.dueAt ?? null, url: e.url, meta, status: "open", snoozedUntil: null, resolvedAt: null, createdAt: new Date().toISOString(), version: 1 } as never;
    const t0 = Date.now();
    let first = 0, text = "";
    const reader = streamCard(userId, item, { cache: false }).getReader();
    const dec = new TextDecoder();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!first) first = Date.now() - t0;
      text += dec.decode(value);
    }
    const fell = text.includes(FALLBACK_MARK);
    const actions = [...new Set([...text.matchAll(/@([A-Z][A-Za-z]+)\(/g)].map((m) => m[1]))];
    console.log(`[${t}] ${c.type} "${String(c.title || e.title).slice(0, 50)}" first=${first}ms total=${Date.now() - t0}ms ${fell ? "FALLBACK" : "model"} actions=${actions.join(",")}`);
    if (process.env.SHOW) console.log(text);
  }
}
