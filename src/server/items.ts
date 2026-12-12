import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, sql, desc, lte, notInArray } from "drizzle-orm";
import type { AppConnection, ConnectionInfo, FeedItem, FeedResponse, Source, Stats } from "@/lib/schemas";
import { CORE, DEMO_CATALOGUE, isCore, prettySlug } from "@/lib/toolkits";
import { bucketOf, MINUTES_SAVED } from "@/lib/feed";
import { db } from "./db";
import { actionItems, actionLog, connections, type ActionItemRow } from "./schema";
import { demoItems, DEMO_STATS_BASE } from "./demo/seed";
import { peekCatalogue } from "./catalogue";
import type { AppUser } from "./auth";

export function toFeedItem(r: ActionItemRow): FeedItem {
  return {
    id: r.id,
    source: r.source as FeedItem["source"],
    type: r.type as FeedItem["type"],
    title: r.title,
    summary: r.summary,
    why: r.why,
    priority: r.priority as FeedItem["priority"],
    dueAt: r.dueAt?.toISOString() ?? null,
    url: r.url,
    meta: r.meta ?? {},
    status: r.status as FeedItem["status"],
    snoozedUntil: r.snoozedUntil?.toISOString() ?? null,
    resolvedAt: r.resolvedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    version: r.version,
  };
}

/* ---------- demo state (cookie) ---------- */
export const DEMO_STATE = "ab_demo_state";
type DemoState = Record<string, { s: "done" | "snoozed" | "dismissed"; u?: string; t?: number; a?: string }>;
export async function readDemoState(): Promise<DemoState> {
  try {
    return JSON.parse((await cookies()).get(DEMO_STATE)?.value ?? "{}") as DemoState;
  } catch {
    return {};
  }
}
export async function writeDemoState(state: DemoState) {
  (await cookies()).set(DEMO_STATE, JSON.stringify(state), { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 60 * 24 * 7 });
}

/* Demo: extra apps "connected" in this browser (simulated, cookie only). */
export const DEMO_APPS = "ab_demo_apps";
export async function readDemoApps(): Promise<string[]> {
  try {
    const v = JSON.parse((await cookies()).get(DEMO_APPS)?.value ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((s): s is string => typeof s === "string" && DEMO_CATALOGUE.some((a) => a.slug === s && !isCore(s))) : [];
  } catch {
    return [];
  }
}
export async function writeDemoApps(slugs: string[]) {
  (await cookies()).set(DEMO_APPS, JSON.stringify([...new Set(slugs)].slice(0, 30)), { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 60 * 24 * 7 });
}

function demoFeed(state: DemoState, apps: string[] = []): FeedResponse {
  const now = Date.now();
  const all = demoItems().map((it) => {
    const st = state[it.id];
    if (!st) return it;
    if (st.s === "snoozed" && st.u && Date.parse(st.u) <= now) return it;
    return { ...it, status: st.s, snoozedUntil: st.u ?? null, resolvedAt: st.t ? new Date(st.t).toISOString() : null };
  });
  const open = all.filter((i) => i.status === "open");
  const snoozed = all.filter((i) => i.status === "snoozed");
  const burned = all.filter((i) => i.status === "done");
  const burnedNow = burned.length;
  const stats: Stats = {
    open: open.length,
    now: open.filter((i) => bucketOf(i) === "NOW").length,
    snoozed: DEMO_STATS_BASE.snoozed + snoozed.length,
    burned: DEMO_STATS_BASE.burned + burnedNow,
    burnedWeek: DEMO_STATS_BASE.burnedWeek + burnedNow,
    minutesToday: DEMO_STATS_BASE.minutesToday + burned.reduce((a, i) => a + (MINUTES_SAVED[i.type] ?? 3), 0),
  };
  return {
    items: open,
    snoozed,
    burned,
    stats,
    demo: true,
    syncedAt: new Date(now - 2 * 60_000).toISOString(),
    connections: (["gmail", "github", "googlecalendar"] as Source[]).map((toolkit) => ({ toolkit, status: "active", lastSyncAt: new Date(now - 2 * 60_000).toISOString() })),
    apps: apps.map((toolkit) => ({ toolkit, name: DEMO_CATALOGUE.find((a) => a.slug === toolkit)?.name ?? prettySlug(toolkit), status: "active" })),
  };
}

/* ---------- feed ---------- */
export async function getFeed(user: AppUser): Promise<FeedResponse> {
  if (user.demo) return demoFeed(await readDemoState(), await readDemoApps());
  const d = await db();
  // Wake snoozed items whose time has passed (always scoped to this user).
  await d
    .update(actionItems)
    .set({ status: "open", snoozedUntil: null, updatedAt: new Date() })
    .where(and(eq(actionItems.userId, user.id), eq(actionItems.status, "snoozed"), lte(actionItems.snoozedUntil, new Date())));
  const weekAgo = new Date(Date.now() - 7 * 86_400_000);
  const rows = await d
    .select()
    .from(actionItems)
    .where(and(eq(actionItems.userId, user.id), sql`(${actionItems.status} in ('open','snoozed') or (${actionItems.status} = 'done' and ${actionItems.resolvedAt} >= ${weekAgo}))`))
    .orderBy(desc(actionItems.updatedAt))
    .limit(300);
  const items = rows.map(toFeedItem);
  const open = items.filter((i) => i.status === "open");
  const snoozed = items.filter((i) => i.status === "snoozed");
  const burned = items.filter((i) => i.status === "done");
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const [{ total }] = await d
    .select({ total: sql<number>`count(*)::int` })
    .from(actionItems)
    .where(and(eq(actionItems.userId, user.id), eq(actionItems.status, "done")));
  const conns = await getConnections(user);
  const apps = await getAppConnections(user);
  const stats: Stats = {
    open: open.length,
    now: open.filter((i) => bucketOf(i) === "NOW").length,
    snoozed: snoozed.length,
    burned: total,
    burnedWeek: burned.length,
    minutesToday: burned.filter((i) => i.resolvedAt && Date.parse(i.resolvedAt) >= startOfDay.getTime()).reduce((a, i) => a + (MINUTES_SAVED[i.type] ?? 3), 0),
  };
  const syncedAt = conns.map((c) => c.lastSyncAt).filter(Boolean).sort().at(-1) ?? null;
  return { items: open, snoozed, burned, stats, connections: conns, apps, demo: false, syncedAt };
}

export async function getConnections(user: AppUser): Promise<ConnectionInfo[]> {
  if (user.demo) return demoFeed({}).connections;
  const d = await db();
  const rows = await d.select().from(connections).where(eq(connections.userId, user.id));
  return (["gmail", "github", "googlecalendar"] as Source[]).map((toolkit) => {
    const r = rows.find((x) => x.toolkit === toolkit);
    return { toolkit, status: (r?.status ?? "none") as ConnectionInfo["status"], lastSyncAt: r?.lastSyncAt?.toISOString() ?? null };
  });
}

/** Connected apps outside the core three (any Composio toolkit). Never synced. */
export async function getAppConnections(user: AppUser): Promise<AppConnection[]> {
  if (user.demo) return demoFeed({}, await readDemoApps()).apps;
  const d = await db();
  const rows = await d
    .select({ toolkit: connections.toolkit, status: connections.status })
    .from(connections)
    .where(and(eq(connections.userId, user.id), notInArray(connections.toolkit, [...CORE])))
    .orderBy(connections.createdAt);
  const names = peekCatalogue();
  return rows.map((r) => ({ toolkit: r.toolkit, name: names?.find((a) => a.slug === r.toolkit)?.name ?? prettySlug(r.toolkit), status: r.status as AppConnection["status"] }));
}

/** Loads one item, only if it belongs to this user. */
export async function getItem(user: AppUser, id: string): Promise<FeedItem | null> {
  if (user.demo) return demoItems().find((i) => i.id === id) ?? null;
  const d = await db();
  const [r] = await d.select().from(actionItems).where(and(eq(actionItems.id, id), eq(actionItems.userId, user.id))).limit(1);
  return r ? toFeedItem(r) : null;
}

/** `action` (demo only) records which card action resolved the item, for the Activity list. */
export async function setStatus(user: AppUser, id: string, status: "open" | "snoozed" | "done" | "dismissed", until?: string, action?: string) {
  if (user.demo) {
    const st = await readDemoState();
    if (status === "open") delete st[id];
    else st[id] = { s: status, u: until, t: Date.now(), ...(action ? { a: action } : {}) };
    await writeDemoState(st);
    return true;
  }
  const d = await db();
  const res = await d
    .update(actionItems)
    .set({
      status,
      snoozedUntil: status === "snoozed" && until ? new Date(until) : null,
      resolvedAt: status === "done" || status === "dismissed" ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(and(eq(actionItems.id, id), eq(actionItems.userId, user.id)))
    .returning({ id: actionItems.id });
  return res.length > 0;
}

export async function logAction(user: AppUser, entry: { itemId?: string; action: string; args: unknown; result: unknown; ok: boolean; idempotencyKey?: string }) {
  if (user.demo) return;
  const d = await db();
  await d
    .insert(actionLog)
    .values({ userId: user.id, itemId: entry.itemId, action: entry.action, args: entry.args, result: entry.result, ok: entry.ok, idempotencyKey: entry.idempotencyKey })
    .onConflictDoNothing();
}

export async function findLogged(user: AppUser, idempotencyKey: string) {
  if (user.demo) return null;
  const d = await db();
  const [r] = await d.select().from(actionLog).where(and(eq(actionLog.userId, user.id), eq(actionLog.idempotencyKey, idempotencyKey))).limit(1);
  return r ?? null;
}

export const contentHash = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 32);

