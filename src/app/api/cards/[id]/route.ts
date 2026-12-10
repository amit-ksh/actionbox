import { z } from "zod";
import { getItem } from "@/server/items";
import { getCachedCard, streamCard } from "@/server/render-card";
import { templateCard } from "@/openui/templates";
import { json, withUser } from "@/server/http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const headers = (source: string) => ({ "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-card-source": source });

/** GET -> streamed OpenUI Lang for one item (cached per item + version; template on failure). */
export const GET = withUser(async (user, req, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return json({ error: "Bad id" }, 400);
  const item = await getItem(user, id);
  if (!item) return json({ error: "Not found" }, 404);

  // Demo mode: pre-rendered card, no LLM call.
  if (user.demo) return new Response(templateCard(item), { headers: headers("demo") });

  const fresh = new URL(req.url).searchParams.get("fresh") === "1";
  if (!fresh) {
    const cached = await getCachedCard(user.id, item);
    if (cached) return new Response(cached, { headers: headers("cache") });
  }
  return new Response(streamCard(user.id, item, { cache: true }), { headers: headers("model") });
});
