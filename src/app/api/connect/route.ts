import { z } from "zod";
import { DEMO_CATALOGUE, isCore, ToolkitSlug } from "@/lib/toolkits";
import { authorize, composioConfigured } from "@/server/composio";
import { findApp } from "@/server/catalogue";
import { db } from "@/server/db";
import { connections } from "@/server/schema";
import { readDemoApps, writeDemoApps } from "@/server/items";
import { json, withUser } from "@/server/http";

export const dynamic = "force-dynamic";

const Body = z.object({ toolkit: ToolkitSlug, from: z.enum(["connections", "onboarding"]).optional() });

/**
 * POST {toolkit} -> {redirectUrl} to Composio's hosted OAuth page, or {redirectUrl: null, alreadyConnected: true}.
 * Any toolkit in the Composio catalogue with Composio-managed auth may be connected; only the core three are synced.
 */
export const POST = withUser(async (user, req) => {
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Unknown app" }, 400);
  const { toolkit } = p.data;

  if (user.demo) {
    // Demo: simulated. Core apps are already connected; extras are remembered in a cookie.
    const app = DEMO_CATALOGUE.find((a) => a.slug === toolkit);
    if (!app) return json({ error: "Unknown app" }, 400);
    if (!app.managed) return json({ error: app.reason ?? "This app needs setup first." }, 422);
    if (!isCore(toolkit)) await writeDemoApps([...(await readDemoApps()), toolkit]);
    return json({ redirectUrl: null, alreadyConnected: true, simulated: true });
  }

  if (!composioConfigured()) return json({ error: "Connections are not configured yet." }, 503);
  if (!isCore(toolkit)) {
    const app = await findApp(toolkit);
    if (!app) return json({ error: "Unknown app" }, 400);
    if (!app.managed) return json({ error: app.reason ?? "This app needs setup first." }, 422);
  }
  const origin = process.env.APP_URL && !process.env.AMPLIFY_BACKEND_BRANCH_ARN ? process.env.APP_URL : new URL(req.url).origin;
  const back = `${origin}/${p.data.from ?? "connections"}?connected=${toolkit}`;
  const { id, redirectUrl, alreadyConnected } = await authorize(user.id, toolkit, back);
  const status = alreadyConnected ? "active" : "initiated";
  const d = await db();
  await d
    .insert(connections)
    .values({ userId: user.id, toolkit, composioAccountId: id, status })
    .onConflictDoUpdate({ target: [connections.userId, connections.toolkit], set: { composioAccountId: id, status } });
  return json({ redirectUrl, alreadyConnected });
});
