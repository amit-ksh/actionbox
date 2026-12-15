import { ComposeExecuteRequest } from "@/lib/schemas";
import { executeCompose } from "@/server/compose";
import { firstIssue } from "@/lib/compose";
import { json, rateLimited, withUser } from "@/server/http";
import { recordUsage, requireQuota } from "@/server/billing";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * POST {action: ComposeAction, confirmed: true, idempotencyKey}. The action is re-validated here (allow-listed
 * union, limits), the app must be connected for this user, and it maps to a fixed Composio slug.
 */
export const POST = withUser(async (user, req) => {
  const body = await req.json().catch(() => null);
  const parsed = ComposeExecuteRequest.safeParse(body);
  if (!parsed.success) {
    const type = (body as { action?: { type?: unknown } } | null)?.action?.type;
    console.warn("rejected compose action", JSON.stringify(typeof type === "string" ? type.slice(0, 40) : null));
    const confirmMissing = (body as { confirmed?: unknown } | null)?.confirmed !== true;
    return json({ error: confirmMissing ? "Confirm it first." : firstIssue(parsed.error) }, confirmMissing ? 428 : 400);
  }
  const wait = user.demo ? 0 : rateLimited(`compose-run:${user.id}`, 20, 60_000);
  if (wait) return json({ error: "Too many actions in a short time. Wait a minute, then try again." }, 429, { "retry-after": String(wait) });
  await requireQuota(user, "compose"); // 402 when this month's composed actions are used up
  const result = await executeCompose(user, parsed.data);
  if (result.ok && !result.duplicate) await recordUsage(user, "compose");
  return json(result);
});
