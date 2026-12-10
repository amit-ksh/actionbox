import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { ToolkitSlug } from "@/lib/toolkits";
import { composioConfigured, deleteAccount, listAccounts } from "@/server/composio";
import { db } from "@/server/db";
import { actionItems, connections } from "@/server/schema";
import { getAppConnections, getConnections, readDemoApps, writeDemoApps } from "@/server/items";
import { json, withUser } from "@/server/http";

export const dynamic = "force-dynamic";

const MAP: Record<string, "initiated" | "active" | "failed" | "expired"> = {
  ACTIVE: "active", INITIATED: "initiated", INITIALIZING: "initiated", FAILED: "failed", EXPIRED: "expired", INACTIVE: "expired", REVOKED: "expired",
};

/** GET -> connection statuses (core + any other connected app), refreshed from Composio (initiated -> active after the redirect). */
export const GET = withUser(async (user) => {
  if (!user.demo && composioConfigured()) {
    try {
      const remote = await listAccounts(user.id);
      const d = await db();
      const toolkits = [...new Set(remote.map((a) => a.toolkit))].filter((t) => ToolkitSlug.safeParse(t).success);
      for (const toolkit of toolkits) {
        const mine = remote.filter((a) => a.toolkit === toolkit);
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
  return json({ connections: await getConnections(user), apps: await getAppConnections(user), demo: user.demo });
});

const Del = z.object({ toolkit: ToolkitSlug });

/** DELETE {toolkit}: disconnect at Composio and delete that source's open items (FR-2). */
export const DELETE = withUser(async (user, req) => {
  const p = Del.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Unknown app" }, 400);
  if (user.demo) {
    await writeDemoApps((await readDemoApps()).filter((s) => s !== p.data.toolkit));
    return json({ ok: true, simulated: true });
  }
  const d = await db();
  const [row] = await d.select().from(connections).where(and(eq(connections.userId, user.id), eq(connections.toolkit, p.data.toolkit))).limit(1);
  if (row?.composioAccountId) await deleteAccount(row.composioAccountId).catch((e) => console.error("composio delete", (e as Error).message));
  await d.delete(actionItems).where(and(eq(actionItems.userId, user.id), eq(actionItems.source, p.data.toolkit), eq(actionItems.status, "open")));
  await d.delete(connections).where(and(eq(connections.userId, user.id), eq(connections.toolkit, p.data.toolkit)));
  return json({ ok: true });
});
