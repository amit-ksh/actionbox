import { z } from "zod";
import { getFeed, setStatus } from "@/server/items";
import { json, withUser } from "@/server/http";

export const dynamic = "force-dynamic";

export const GET = withUser(async (user) => json(await getFeed(user)));

const Patch = z.object({
  id: z.string().uuid(),
  status: z.enum(["open", "snoozed", "done", "dismissed"]),
  until: z.string().datetime().optional(),
});

/** Snooze / dismiss / done / undo (back to open). Always scoped to the user's own row. */
export const PATCH = withUser(async (user, req) => {
  const p = Patch.safeParse(await req.json().catch(() => null));
  if (!p.success) return json({ error: "Invalid request" }, 400);
  if (p.data.status === "snoozed" && !p.data.until) return json({ error: "Snooze needs a time" }, 400);
  const ok = await setStatus(user, p.data.id, p.data.status, p.data.until);
  return ok ? json({ ok: true }) : json({ error: "Item not found" }, 404);
});
