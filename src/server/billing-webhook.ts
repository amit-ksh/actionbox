import "server-only";
import { eq, sql } from "drizzle-orm";
import { EventName, type EventEntity } from "@paddle/paddle-node-sdk";
import { db } from "./db";
import { billingSubscriptions } from "./schema";

type SubscriptionEvent = Extract<EventEntity, { eventType: EventName.SubscriptionCreated | EventName.SubscriptionUpdated | EventName.SubscriptionCanceled | EventName.SubscriptionActivated | EventName.SubscriptionPastDue | EventName.SubscriptionPaused | EventName.SubscriptionResumed | EventName.SubscriptionTrialing }>;

const SUBSCRIPTION_EVENTS = new Set<string>([
  EventName.SubscriptionCreated, EventName.SubscriptionUpdated, EventName.SubscriptionCanceled, EventName.SubscriptionActivated,
  EventName.SubscriptionPastDue, EventName.SubscriptionPaused, EventName.SubscriptionResumed, EventName.SubscriptionTrialing,
]);

/**
 * Applies one verified Paddle event. Idempotent: an upsert keyed on the user, skipped when an
 * equal-or-newer event was already applied (Paddle retries and does not guarantee order).
 */
export async function processPaddleEvent(event: EventEntity): Promise<void> {
  if (!SUBSCRIPTION_EVENTS.has(event.eventType)) return;
  const s = (event as SubscriptionEvent).data;
  const d = await db();

  // The checkout passes customData.user_id; later events carry it too. Fall back to a row we already have.
  let userId = typeof s.customData?.user_id === "string" ? s.customData.user_id : null;
  if (!userId) {
    const [row] = await d.select({ userId: billingSubscriptions.userId }).from(billingSubscriptions).where(eq(billingSubscriptions.paddleSubscriptionId, s.id)).limit(1);
    userId = row?.userId ?? null;
  }
  if (!userId) {
    console.warn(`paddle ${event.eventType} ${s.id}: no user_id in custom data; ignored`);
    return;
  }
  const exists = await d.execute(sql`select 1 from auth."user" where id = ${userId} limit 1`);
  if (!exists.rows.length) {
    console.warn(`paddle ${event.eventType} ${s.id}: unknown user; ignored`);
    return;
  }

  const occurredAt = new Date(event.occurredAt);
  const interval = s.billingCycle?.interval === "year" ? "year" : s.billingCycle?.interval === "month" ? "month" : null;
  const values = {
    userId,
    paddleSubscriptionId: s.id,
    paddleCustomerId: s.customerId,
    status: s.status,
    priceId: s.items?.[0]?.price?.id ?? null,
    billingInterval: interval,
    currentPeriodEnd: s.currentBillingPeriod?.endsAt ? new Date(s.currentBillingPeriod.endsAt) : null,
    cancelAt: s.scheduledChange?.action === "cancel" ? new Date(s.scheduledChange.effectiveAt) : null,
    eventOccurredAt: occurredAt,
    updatedAt: new Date(),
  };
  await d
    .insert(billingSubscriptions)
    .values(values)
    .onConflictDoUpdate({
      target: billingSubscriptions.userId,
      set: values,
      setWhere: sql`${billingSubscriptions.eventOccurredAt} <= ${occurredAt.toISOString()}::timestamptz`,
    });
  console.log(`paddle ${event.eventType} ${s.id}: status=${s.status}`);
}
