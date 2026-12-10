import { z } from "zod";
import { getFeed } from "@/server/items";
import { fallbackAnswer, streamAsk } from "@/server/render-card";
import { openuiConfigured } from "@/server/llm";
import { json, withUser } from "@/server/http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const Body = z.object({ q: z.string().trim().min(1).max(500) });

/** POST {q} -> streamed OpenUI Lang answer screen (read-only). */
export const POST = withUser(async (user, req) => {
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Ask a question" }, 400);
  const feed = await getFeed(user);
  const h = { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" };
  if (user.demo || !openuiConfigured()) return new Response(fallbackAnswer(p.data.q, feed.items), { headers: { ...h, "x-card-source": "template" } });
  return new Response(streamAsk(p.data.q, feed.items), { headers: { ...h, "x-card-source": "model" } });
});
