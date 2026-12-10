import { demoItems } from "@/server/demo/seed";
import { streamCard } from "@/server/render-card";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Dev-only (T-05 spike): stream a model-generated card for a seeded item. Disabled in deployments. */
export async function GET(req: Request) {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  const i = Number(new URL(req.url).searchParams.get("i") ?? 0);
  const item = demoItems()[Math.max(0, Math.min(6, i))];
  return new Response(streamCard("dev", item, { cache: false }), { headers: { "content-type": "text/plain; charset=utf-8", "x-card-source": "model" } });
}
