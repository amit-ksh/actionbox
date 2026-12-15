import { getSubscription, paddle } from "@/server/billing";
import { json, withUser } from "@/server/http";

export const dynamic = "force-dynamic";

/** POST -> { url } of a fresh Paddle customer portal session for the signed-in user's own subscription. */
export const POST = withUser(async (user) => {
  const sub = await getSubscription(user.id);
  if (!sub) return json({ error: "You don't have a subscription yet." }, 404);
  const session = await paddle().customerPortalSessions.create(sub.paddleCustomerId, [sub.paddleSubscriptionId]);
  const deep = session.urls.subscriptions?.[0];
  return json({ url: session.urls.general.overview, cancelUrl: deep?.cancelSubscription ?? null });
}, { allowDemo: false });
