import { z } from "zod";
import { getFeed, logAction, setStatus } from "@/server/items";
import { json, withUser } from "@/server/http";

export const dynamic = "force-dynamic";

export const GET = withUser(async (user) => json(await getFeed(user)));

const Patch = z.object({
  id: z.string().uuid(),
  status: z.enum(["open", "snoozed", "done", "dismissed"]),
  until: z.string().datetime().optional(),
});

/** Activity log names for status changes made outside a card action (swipe, keyboard, wake, undo). */
const STATUS_ACTION = { open: "Reopen", snoozed: "Snooze", done: "MarkDone", dismissed: "Dismiss" } as const;

/** Snooze / dismiss / done / undo (back to open). Always scoped to the user's own row. */
export const PATCH = withUser(async (user, req) => {
  const p = Patch.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Invalid request" }, 400);
  if (p.data.status === "snoozed" && !p.data.until) return json({ error: "Snooze needs a time" }, 400);
  const ok = await setStatus(user, p.data.id, p.data.status, p.data.until);
  if (!ok) return json({ error: "Item not found" }, 404);
  await logAction(user, { itemId: p.data.id, action: STATUS_ACTION[p.data.status], args: { status: p.data.status, until: p.data.until }, result: null, ok: true });
  return json({ ok: true });
});
