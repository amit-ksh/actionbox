import { z } from "zod";
import { Source } from "@/lib/schemas";
import { authorize, composioConfigured } from "@/server/composio";
import { db } from "@/server/db";
import { connections } from "@/server/schema";
import { json, withUser } from "@/server/http";

export const dynamic = "force-dynamic";

const Body = z.object({ toolkit: Source, from: z.enum(["connections", "onboarding"]).optional() });

/** POST {toolkit} -> {redirectUrl} to Composio's hosted OAuth page, or {redirectUrl: null, alreadyConnected: true}. */
export const POST = withUser(async (user, req) => {
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Unknown app" }, 400);
  if (!composioConfigured()) return json({ error: "Connections are not configured yet." }, 503);
  const origin = process.env.APP_URL && !process.env.AMPLIFY_BACKEND_BRANCH_ARN ? process.env.APP_URL : new URL(req.url).origin;
  const back = `${origin}/${p.data.from ?? "connections"}?connected=${p.data.toolkit}`;
  const { id, redirectUrl, alreadyConnected } = await authorize(user.id, p.data.toolkit, back);
  const status = alreadyConnected ? "active" : "initiated";
  const d = await db();
  await d
    .insert(connections)
    .values({ userId: user.id, toolkit: p.data.toolkit, composioAccountId: id, status })
    .onConflictDoUpdate({ target: [connections.userId, connections.toolkit], set: { composioAccountId: id, status } });
  return json({ redirectUrl, alreadyConnected });
}, { allowDemo: false });
