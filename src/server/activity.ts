import "server-only";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { actionLabel, type ActivityEntry, type ActivityResponse } from "@/lib/activity";
import { seeded } from "@/components/ui";
import { db } from "./db";
import { actionItems, actionLog } from "./schema";
import { demoItems } from "./demo/seed";
import { readDemoState } from "./items";
import { readDemoComposed } from "./compose";
import type { AppUser } from "./auth";

const DAY = 86_400_000;
const LIMIT = 4000;

/**
 * The user's activity for the last 53 weeks: every action_log row, plus items resolved without one
 * (closed at the source by sync, or resolved before logging existed). Always scoped to user.id.
 */
export async function getActivity(user: AppUser, now = new Date()): Promise<ActivityResponse> {
  const since = new Date(now.getTime() - 371 * DAY);
  if (user.demo) return { entries: await demoActivity(now), since: since.toISOString(), demo: true };
  const d = await db();
  const logs = await d
    .select({ id: actionLog.id, at: actionLog.createdAt, action: actionLog.action, ok: actionLog.ok, itemId: actionLog.itemId, args: actionLog.args })
    .from(actionLog)
    .where(and(eq(actionLog.userId, user.id), gte(actionLog.createdAt, since)))
    .orderBy(desc(actionLog.createdAt))
    .limit(LIMIT);
  const itemIds = [...new Set(logs.map((l) => l.itemId).filter((x): x is string => Boolean(x)))];
  const items = itemIds.length
    ? await d
        .select({ id: actionItems.id, title: actionItems.title, source: actionItems.source })
        .from(actionItems)
        .where(and(eq(actionItems.userId, user.id), inArray(actionItems.id, itemIds)))
    : [];
  const byId = new Map(items.map((i) => [i.id, i]));
  const resolved = await d
    .select({ id: actionItems.id, at: actionItems.updatedAt, status: actionItems.status, title: actionItems.title, source: actionItems.source })
    .from(actionItems)
    .where(
      and(
        eq(actionItems.userId, user.id),
        inArray(actionItems.status, ["done", "dismissed", "closed"]),
        gte(actionItems.updatedAt, since),
        sql`not exists (select 1 from ${actionLog} l where l.user_id = ${user.id} and l.item_id = ${actionItems.id})`,
      ),
    )
    .orderBy(desc(actionItems.updatedAt))
    .limit(LIMIT);
  const entries: ActivityEntry[] = [
    ...logs.map((l) => {
      const it = l.itemId ? byId.get(l.itemId) : undefined;
      // Composer actions have no item: their redacted args carry the app and a short title.
      const a = (l.args ?? {}) as { app?: unknown; title?: unknown };
      const title = it?.title ?? (typeof a.title === "string" ? a.title : null);
      const toolkit = it?.source ?? (typeof a.app === "string" ? a.app : null);
      return { id: l.id, at: l.at.toISOString(), action: l.action, label: actionLabel(l.action), ok: l.ok, title, toolkit };
    }),
    ...resolved.map((r) => ({ id: `item:${r.id}`, at: r.at.toISOString(), action: r.status, label: actionLabel(r.status), ok: true, title: r.title, toolkit: r.source })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return { entries, since: since.toISOString(), demo: false };
}

const DEMO_ACTIONS = ["ApprovePR", "SendReply", "RSVP", "MarkDone", "Snooze", "CommentIssue", "SendNudge", "ArchiveEmail", "MoveEvent", "Dismiss", "RequestChanges", "CloseIssue"];
const FOR_SOURCE: Record<string, string[]> = {
  github: ["ApprovePR", "RequestChanges", "CommentIssue", "CloseIssue", "MarkDone"],
  gmail: ["SendReply", "SendNudge", "ArchiveEmail", "Snooze", "Dismiss"],
  googlecalendar: ["RSVP", "MoveEvent", "MarkDone", "Snooze"],
};

/** Deterministic demo history: each calendar day has its own seed, so the grid is stable across reloads. */
async function demoActivity(now: Date): Promise<ActivityEntry[]> {
  const pool = demoItems();
  const out: ActivityEntry[] = [];
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let back = 1; back <= 364; back++) {
    const day = new Date(today);
    day.setDate(day.getDate() - back);
    const seed = day.getFullYear() * 400 + day.getMonth() * 32 + day.getDate();
    const r = seeded(seed);
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    const busy = r();
    const n = busy < (weekend ? 0.75 : 0.28) ? 0 : Math.floor(r() * (weekend ? 3 : 9)) + 1;
    for (let k = 0; k < n; k++) {
      const it = pool[Math.floor(r() * pool.length)];
      const choices = FOR_SOURCE[it.source] ?? DEMO_ACTIONS;
      const action = choices[Math.floor(r() * choices.length)];
      const at = new Date(day);
      at.setHours(8 + Math.floor(r() * 11), Math.floor(r() * 60));
      out.push({ id: `demo:${dayKeyOf(day)}:${k}`, at: at.toISOString(), action, label: actionLabel(action), ok: r() > 0.05, title: it.title, toolkit: it.source });
    }
  }
  // Today: what this demo visitor actually did (from the demo state cookie).
  const state = await readDemoState();
  for (const [id, st] of Object.entries(state)) {
    const it = pool.find((p) => p.id === id);
    if (!it || !st.t) continue;
    const action = st.a ?? (st.s === "done" ? "MarkDone" : st.s === "snoozed" ? "Snooze" : "Dismiss");
    out.push({ id: `demo:now:${id}`, at: new Date(st.t).toISOString(), action, label: actionLabel(action), ok: true, title: it.title, toolkit: it.source });
  }
  // Today: what this visitor started from the composer (simulated).
  for (const c of await readDemoComposed()) {
    out.push({ id: `demo:compose:${c.k}`, at: new Date(c.t).toISOString(), action: c.a, label: actionLabel(c.a), ok: true, title: c.title || null, toolkit: c.a.split(".")[0] });
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

const dayKeyOf = (d: Date) => `${d.getFullYear()}${d.getMonth() + 1}${d.getDate()}`;
