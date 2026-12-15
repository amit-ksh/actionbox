import "server-only";
import { and, count, eq, gte } from "drizzle-orm";
import { Environment, LogLevel, Paddle } from "@paddle/paddle-node-sdk";
import { db } from "./db";
import { actionItems, billingSubscriptions, usageEvents } from "./schema";
import { ActionError } from "./actions";
import type { AppUser } from "./auth";

/** Monthly limits per plan (the pricing table on the landing page). Limits are hard: no overage charges. */
export const LIMITS = {
  free: { items: 24, ask: 10, compose: 7 },
  pro: { items: 1000, ask: 83, compose: 63 },
} as const;
export type PlanId = keyof typeof LIMITS;
export type Metric = keyof (typeof LIMITS)["free"];

const METRIC_NAME: Record<Metric, string> = { items: "new action items", ask: "Ask answers", compose: "composed actions" };

/** Statuses that keep Pro. past_due keeps access while Paddle retries the payment (dunning). */
const PRO_STATUSES = new Set(["active", "trialing", "past_due"]);

export function paddleEnv(): "sandbox" | "production" {
  return process.env.PADDLE_ENV === "production" ? "production" : "sandbox";
}

let _paddle: Paddle | null = null;
/** Server-side Paddle client. The API key is a secret (aws amplifygen3 var set PADDLE_API_KEY --secret). */
export function paddle(): Paddle {
  const key = process.env.PADDLE_API_KEY;
  if (!key) throw new Error("PADDLE_API_KEY is not set");
  _paddle ??= new Paddle(key, { environment: paddleEnv() === "production" ? Environment.production : Environment.sandbox, logLevel: LogLevel.error });
  return _paddle;
}

/** What the browser needs for Paddle.js checkout. All of it is public by design. */
export function checkoutConfig() {
  const token = process.env.PADDLE_CLIENT_TOKEN ?? "";
  const monthly = process.env.PADDLE_PRICE_MONTHLY ?? "";
  const annual = process.env.PADDLE_PRICE_ANNUAL ?? "";
  return token && monthly && annual ? { token, env: paddleEnv(), prices: { monthly, annual } } : null;
}

/** Start of the current usage period: the calendar month, UTC. */
export function periodStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export async function getSubscription(userId: string) {
  const d = await db();
  const [row] = await d.select().from(billingSubscriptions).where(eq(billingSubscriptions.userId, userId)).limit(1);
  return row ?? null;
}

export async function getPlan(user: Pick<AppUser, "id" | "demo">): Promise<PlanId> {
  if (user.demo) return "pro"; // the demo is simulated and never metered
  const sub = await getSubscription(user.id);
  return sub && PRO_STATUSES.has(sub.status) ? "pro" : "free";
}

/** This month's use of each metric. */
export async function getUsage(userId: string): Promise<Record<Metric, number>> {
  const d = await db();
  const since = periodStart();
  const [items] = await d.select({ n: count() }).from(actionItems).where(and(eq(actionItems.userId, userId), gte(actionItems.createdAt, since)));
  const rows = await d
    .select({ metric: usageEvents.metric, n: count() })
    .from(usageEvents)
    .where(and(eq(usageEvents.userId, userId), gte(usageEvents.createdAt, since)))
    .groupBy(usageEvents.metric);
  const by = Object.fromEntries(rows.map((r) => [r.metric, Number(r.n)]));
  return { items: Number(items?.n ?? 0), ask: by.ask ?? 0, compose: by.compose ?? 0 };
}

/** How many more of `metric` the user may use this month (Infinity for the demo). */
export async function remaining(user: Pick<AppUser, "id" | "demo">, metric: Metric): Promise<number> {
  if (user.demo) return Infinity;
  const [plan, used] = await Promise.all([getPlan(user), getUsage(user.id)]);
  return Math.max(0, LIMITS[plan][metric] - used[metric]);
}

/** Throws 402 when the monthly limit for `metric` is used up. */
export async function requireQuota(user: Pick<AppUser, "id" | "demo">, metric: Exclude<Metric, "items">): Promise<void> {
  if (user.demo) return;
  const plan = await getPlan(user);
  if ((await remaining(user, metric)) > 0) return;
  const limit = LIMITS[plan][metric];
  throw new ActionError(
    plan === "free"
      ? `You've used your ${limit} free ${METRIC_NAME[metric]} this month. Upgrade to Pro for more.`
      : `You've used all ${limit} ${METRIC_NAME[metric]} in Pro this month. They reset on the 1st.`,
    402,
  );
}

export async function recordUsage(user: Pick<AppUser, "id" | "demo">, metric: Exclude<Metric, "items">): Promise<void> {
  if (user.demo) return;
  const d = await db();
  await d.insert(usageEvents).values({ userId: user.id, metric });
}
