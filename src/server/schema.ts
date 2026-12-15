// Drizzle mirror of migrations/ (query only; never push or migrate with drizzle-kit).
import { pgTable, uuid, text, timestamp, jsonb, integer, bigint, boolean, primaryKey } from "drizzle-orm/pg-core";

export const connections = pgTable("connections", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  toolkit: text("toolkit").notNull(),
  composioAccountId: text("composio_account_id"),
  status: text("status").notNull().default("initiated"),
  lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const actionItems = pgTable("action_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  source: text("source").notNull(),
  externalId: text("external_id").notNull(),
  type: text("type").notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  why: text("why"),
  priority: text("priority").notNull(),
  dueAt: timestamp("due_at", { withTimezone: true }),
  url: text("url").notNull(),
  meta: jsonb("meta").$type<Record<string, unknown>>().notNull().default({}),
  status: text("status").notNull().default("open"),
  snoozedUntil: timestamp("snoozed_until", { withTimezone: true }),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  version: integer("version").notNull().default(1),
  contentHash: text("content_hash"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const cardCache = pgTable(
  "card_cache",
  {
    itemId: uuid("item_id").notNull(),
    version: integer("version").notNull(),
    userId: text("user_id").notNull(),
    openuiLang: text("openui_lang").notNull(),
    model: text("model"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.version] })],
);

export const actionLog = pgTable("action_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  itemId: uuid("item_id"),
  action: text("action").notNull(),
  args: jsonb("args"),
  result: jsonb("result"),
  ok: boolean("ok").notNull(),
  idempotencyKey: text("idempotency_key").unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const billingSubscriptions = pgTable("billing_subscriptions", {
  userId: text("user_id").primaryKey(),
  paddleSubscriptionId: text("paddle_subscription_id").notNull().unique(),
  paddleCustomerId: text("paddle_customer_id").notNull(),
  status: text("status").notNull(),
  priceId: text("price_id"),
  billingInterval: text("billing_interval"),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  cancelAt: timestamp("cancel_at", { withTimezone: true }),
  eventOccurredAt: timestamp("event_occurred_at", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const usageEvents = pgTable("usage_events", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  userId: text("user_id").notNull(),
  metric: text("metric").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ActionItemRow = typeof actionItems.$inferSelect;
export type BillingSubscriptionRow = typeof billingSubscriptions.$inferSelect;
export type ConnectionRow = typeof connections.$inferSelect;
