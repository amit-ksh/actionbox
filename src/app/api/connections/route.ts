import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { Source } from "@/lib/schemas";
import { composioConfigured, deleteAccount, listAccounts } from "@/server/composio";
import { db } from "@/server/db";
import { actionItems, connections } from "@/server/schema";
import { getConnections } from "@/server/items";
import { json, withUser } from "@/server/http";

export const dynamic = "force-dynamic";

const MAP: Record<string, "initiated" | "active" | "failed" | "expired"> = {
  ACTIVE: "active", INITIATED: "initiated", INITIALIZING: "initiated", FAILED: "failed", EXPIRED: "expired", INACTIVE: "expired", REVOKED: "expired",
};

/** GET -> connection statuses, refreshed from Composio (initiated -> active after the redirect). */
export const GET = withUser(async (user) => {
  if (!user.demo && composioConfigured()) {
    try {
      const remote = await listAccounts(user.id);
      const d = await db();
      for (const toolkit of Source.options) {
        const mine = remote.filter((a) => a.toolkit === toolkit);
        if (!mine.length) continue;
        const best = mine.find((a) => a.status === "ACTIVE") ?? mine[0];
        await d
          .insert(connections)
          .values({ userId: user.id, toolkit, composioAccountId: best.id, status: MAP[best.status] ?? "initiated" })
          .onConflictDoUpdate({ target: [connections.userId, connections.toolkit], set: { composioAccountId: best.id, status: MAP[best.status] ?? "initiated" } });
      }
    } catch (err) {
      console.error("connections refresh failed", (err as Error).message);
    }
  }
  return json({ connections: await getConnections(user), demo: user.demo });
});

const Del = z.object({ toolkit: Source });

/** DELETE {toolkit}: disconnect at Composio and delete that source's open items (FR-2). */
export const DELETE = withUser(async (user, req) => {
  const p = Del.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Unknown app" }, 400);
  const d = await db();
  const [row] = await d.select().from(connections).where(and(eq(connections.userId, user.id), eq(connections.toolkit, p.data.toolkit))).limit(1);
  if (row?.composioAccountId) await deleteAccount(row.composioAccountId).catch((e) => console.error("composio delete", (e as Error).message));
  await d.delete(actionItems).where(and(eq(actionItems.userId, user.id), eq(actionItems.source, p.data.toolkit), eq(actionItems.status, "open")));
  await d.delete(connections).where(and(eq(connections.userId, user.id), eq(connections.toolkit, p.data.toolkit)));
  return json({ ok: true });
}, { allowDemo: false });
