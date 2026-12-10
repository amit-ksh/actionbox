import { ComposeRequest, propose } from "@/server/compose";
import { json, rateLimited, withUser } from "@/server/http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * POST {text, timezone?} -> one proposed action as OpenUI Lang (or a `none` with a reason). Never runs anything.
 * Signed-in users only (Bedrock is billed per call): at most 10 proposals a minute. Demo returns canned proposals.
 */
export const POST = withUser(async (user, req) => {
  const p = ComposeRequest.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Type what you want to do (up to 1000 characters)." }, 400);
  const wait = user.demo ? 0 : rateLimited(`compose:${user.id}`, 10, 60_000);
  if (wait) return json({ error: "Too many requests in a short time. Wait a minute, then try again." }, 429, { "retry-after": String(wait) });
  return json(await propose(user, p.data));
});
