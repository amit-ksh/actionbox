import { z } from "zod";
import { Source } from "@/lib/schemas";
import { syncToolkit } from "@/server/sync";
import { getConnections } from "@/server/items";
import { json, withUser } from "@/server/http";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Body = z.object({ toolkit: Source.optional() });

/** POST {toolkit?}. One toolkit per request keeps each call under the 60 s limit; the client loops. */
export const POST = withUser(async (user, req) => {
  const p = Body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return json({ error: "Unknown app" }, 400);
  if (user.demo) {
    await new Promise((r) => setTimeout(r, 400));
    return json({ results: [], demo: true });
  }
  const conns = (await getConnections(user)).filter((c) => c.status === "active");
  const targets = p.data.toolkit ? conns.filter((c) => c.toolkit === p.data.toolkit) : conns.slice(0, 1);
  const results = [];
  for (const c of targets) {
    try {
      results.push(await syncToolkit(user.id, c.toolkit));
    } catch (err) {
      console.error(`sync ${c.toolkit} failed: ${String((err as Error).message).slice(0, 200)}`);
      results.push({ toolkit: c.toolkit, error: "Sync failed. Try again in a moment." }); // details stay in the server log
    }
  }
  return json({ results });
});
