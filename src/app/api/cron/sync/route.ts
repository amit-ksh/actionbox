import { timingSafeEqual } from "node:crypto";
import { and, eq, lt, or, isNull, inArray } from "drizzle-orm";
import { db } from "@/server/db";
import { connections } from "@/server/schema";
import { syncToolkit } from "@/server/sync";
import type { Source } from "@/lib/schemas";
import { CORE } from "@/lib/toolkits";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const got = req.headers.get("x-cron-secret") ?? "";
  if (!secret || got.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(secret));
}

/** POST with x-cron-secret: syncs the stalest active core connections (other apps are never synced) for ~45 s. Also keeps the backend warm. */
export async function POST(req: Request) {
  if (!authorized(req)) return Response.json({ error: "Unauthorized", code: "unauthorized" }, { status: 401 });
  const t0 = Date.now();
  const d = await db();
  const stale = await d
    .select({ userId: connections.userId, toolkit: connections.toolkit })
    .from(connections)
    .where(and(eq(connections.status, "active"), inArray(connections.toolkit, [...CORE]), or(isNull(connections.lastSyncAt), lt(connections.lastSyncAt, new Date(Date.now() - 25 * 60_000)))))
    .limit(20);
  const results: unknown[] = [];
  for (const c of stale) {
    if (Date.now() - t0 > 40_000) break;
    try {
      results.push(await syncToolkit(c.userId, c.toolkit as Source, 15_000));
    } catch (err) {
      results.push({ toolkit: c.toolkit, error: (err as Error).message });
    }
  }
  return Response.json({ synced: results.length, pending: stale.length - results.length, ms: Date.now() - t0 });
}
