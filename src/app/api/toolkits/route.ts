import { DEMO_CATALOGUE, pageOf } from "@/lib/toolkits";
import { composioConfigured } from "@/server/composio";
import { getCatalogue } from "@/server/catalogue";
import { json, withUser } from "@/server/http";

export const dynamic = "force-dynamic";

/** GET ?q=&page= -> one page of the Composio toolkit catalogue (cached server-side for an hour). */
export const GET = withUser(async (user, req) => {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").slice(0, 60);
  const page = Number(url.searchParams.get("page") ?? 1);
  if (user.demo || !composioConfigured()) return json({ ...pageOf(DEMO_CATALOGUE, q, page), demo: user.demo });
  return json({ ...pageOf(await getCatalogue(), q, page), demo: false });
});
