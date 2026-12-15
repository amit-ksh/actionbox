import { paddle } from "@/server/billing";
import { processPaddleEvent } from "@/server/billing-webhook";

export const dynamic = "force-dynamic";

/**
 * Paddle notification destination. Verifies the signature on the raw body, applies the event, answers 200.
 * Any failure answers 500 so Paddle retries (only a 2xx counts as delivered).
 */
export async function POST(req: Request) {
  const signature = req.headers.get("paddle-signature") ?? "";
  const raw = await req.text();
  if (!signature || !raw) return Response.json({ error: "Missing signature or body" }, { status: 400 });
  try {
    const event = await paddle().webhooks.unmarshal(raw, process.env.PADDLE_WEBHOOK_SECRET ?? "", signature);
    await processPaddleEvent(event);
    return Response.json({ received: true });
  } catch (err) {
    console.error("paddle webhook failed:", String((err as Error).message).slice(0, 200));
    return Response.json({ error: "Not processed" }, { status: 500 });
  }
}
