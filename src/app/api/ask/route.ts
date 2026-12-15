import { z } from "zod";
import { getFeed } from "@/server/items";
import { fallbackAnswer, streamAsk } from "@/server/render-card";
import { openuiConfigured } from "@/server/llm";
import { json, rateLimited, withUser } from "@/server/http";
import { recordUsage, requireQuota } from "@/server/billing";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const Body = z.object({ q: z.string().trim().min(1).max(500) });

/** POST {q} -> streamed OpenUI Lang answer screen (read-only). At most 10 questions a minute per user. */
export const POST = withUser(async (user, req) => {
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Ask a question" }, 400);
  const wait = user.demo ? 0 : rateLimited(`ask:${user.id}`, 10, 60_000); // demo answers are templates (no model call)
  if (wait) return json({ error: "Too many questions in a short time. Wait a minute, then try again." }, 429, { "retry-after": String(wait) });
  await requireQuota(user, "ask"); // 402 when this month's Ask answers are used up
  const feed = await getFeed(user);
  const h = { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" };
  if (user.demo || !openuiConfigured()) return new Response(fallbackAnswer(p.data.q, feed.items), { headers: { ...h, "x-card-source": "template" } });
  await recordUsage(user, "ask");
  return new Response(streamAsk(p.data.q, feed.items), { headers: { ...h, "x-card-source": "model" } });
});
