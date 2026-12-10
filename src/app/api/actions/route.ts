import { ActionRequest } from "@/lib/schemas";
import { runAction } from "@/server/actions";
import { json, withUser } from "@/server/http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** POST {action, confirmed, idempotencyKey}. Unknown actions are rejected and logged. */
export const POST = withUser(async (user, req) => {
  const body = await req.json().catch(() => null);
  const parsed = ActionRequest.safeParse(body);
  if (!parsed.success) {
    console.warn("rejected action", JSON.stringify((body as { action?: { type?: string } } | null)?.action?.type ?? null));
    return json({ error: "Unknown or invalid action" }, 400);
  }
  return json(await runAction(user, parsed.data));
});
