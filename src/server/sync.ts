import "server-only";
import { and, eq, inArray, notInArray } from "drizzle-orm";
import type { RawEvent, Source } from "@/lib/schemas";
import { isCore } from "@/lib/toolkits";
import { db } from "./db";
import { actionItems, connections } from "./schema";
import { ADAPTERS } from "./adapters";
import { classify, draftReplies } from "./classify";
import { contentHash } from "./items";
import { remaining } from "./billing";

/** Bump when adapters or classification rules change, so stored items are classified again on the next sync. */
const CLASSIFIER_VERSION = 2;

export type SyncResult = { toolkit: Source; fetched: number; kept: number; dropped: number; unchanged: number; closed: number; overLimit: number; provider: string; ms: number };

/**
 * One toolkit per request so each stays well under the 60 s function limit (09 §10).
 * fetch → skip unchanged content_hash → classify (batches of 15) → upsert → auto-close.
 */
export async function syncToolkit(userId: string, toolkit: Source, deadlineMs = 45_000): Promise<SyncResult> {
  if (!isCore(toolkit)) throw new Error(`${toolkit} has no inbox actions yet`);
  const t0 = Date.now();
  const d = await db();
  const [conn] = await d.select().from(connections).where(and(eq(connections.userId, userId), eq(connections.toolkit, toolkit))).limit(1);
  if (!conn || conn.status !== "active") throw new Error(`${toolkit} is not connected`);

  const events: RawEvent[] = await ADAPTERS[toolkit](userId);
  const ids = events.map((e) => e.externalId);
  const existing = ids.length
    ? await d
        .select({ externalId: actionItems.externalId, contentHash: actionItems.contentHash, status: actionItems.status, version: actionItems.version })
        .from(actionItems)
        .where(and(eq(actionItems.userId, userId), eq(actionItems.source, toolkit), inArray(actionItems.externalId, ids)))
    : [];
  const byId = new Map(existing.map((e) => [e.externalId, e]));
  const changedAll = events.filter((e) => byId.get(e.externalId)?.contentHash !== contentHash([CLASSIFIER_VERSION, e.title, e.body, e.meta]));
  const unchanged = events.length - changedAll.length;
  // Plan limit: updates to known items always go through; brand-new ones stop at this month's remaining quota.
  let room = await remaining({ id: userId, demo: false }, "items");
  const changed = changedAll.filter((e) => byId.has(e.externalId) || room-- > 0);
  const overLimit = changedAll.length - changed.length;

  let kept = 0, dropped = 0, provider = "none";
  for (let i = 0; i < changed.length; i += 15) {
    if (Date.now() - t0 > deadlineMs) break;
    const batch = changed.slice(i, i + 15);
    const { results, provider: p } = await classify(batch);
    provider = p;
    for (let k = 0; k < batch.length; k++) {
      const e = batch[k];
      const c = results[k];
      const prev = byId.get(e.externalId);
      if (!c.isAction || !c.type) {
        dropped++;
        if (prev && prev.status === "open") {
          await d.update(actionItems).set({ status: "closed", updatedAt: new Date() })
            .where(and(eq(actionItems.userId, userId), eq(actionItems.source, toolkit), eq(actionItems.externalId, e.externalId)));
        }
        continue;
      }
      kept++;
      const meta: Record<string, unknown> = { ...e.meta };
      if ((c.type === "reply_needed" || c.type === "follow_up") && Date.now() - t0 < deadlineMs - 10_000) {
        const drafts = await draftReplies({ subject: e.title, from: e.people[0] ?? "", body: e.body });
        if (drafts) {
          if (c.type === "follow_up") meta.draft = drafts.concise;
          else meta.drafts = drafts;
        }
      }
      if (!meta.drafts && c.type === "reply_needed") {
        meta.drafts = { concise: "Thanks, got it. I'll get back to you shortly.", friendly: "Thanks so much for this! I'll take a look and get back to you soon.", decline: "Thanks for reaching out. I can't take this on right now." };
      }
      const hash = contentHash([CLASSIFIER_VERSION, e.title, e.body, e.meta]);
      const values = {
        userId,
        source: toolkit,
        externalId: e.externalId,
        type: c.type,
        title: c.title || e.title,
        summary: c.summary,
        why: c.why,
        priority: c.priority,
        dueAt: c.dueAt ? new Date(c.dueAt) : null,
        url: e.url,
        meta,
        contentHash: hash,
        updatedAt: new Date(),
      };
      await d
        .insert(actionItems)
        .values({ ...values, status: "open" })
        .onConflictDoUpdate({
          target: [actionItems.userId, actionItems.source, actionItems.externalId],
          // A changed item bumps version (new card); a resolved one reopens only if it changed.
          set: { ...values, version: (prev?.version ?? 0) + 1, status: prev && (prev.status === "closed") ? "open" : (prev?.status ?? "open") },
        });
    }
  }

  // Auto-close: open items of this source that the source no longer reports (resolved there).
  const closedRows = await d
    .update(actionItems)
    .set({ status: "closed", updatedAt: new Date() })
    .where(and(eq(actionItems.userId, userId), eq(actionItems.source, toolkit), eq(actionItems.status, "open"), ...(ids.length ? [notInArray(actionItems.externalId, ids)] : [])))
    .returning({ id: actionItems.id });

  await d.update(connections).set({ lastSyncAt: new Date() }).where(and(eq(connections.userId, userId), eq(connections.toolkit, toolkit)));
  const result = { toolkit, fetched: events.length, kept, dropped, unchanged, closed: closedRows.length, overLimit, provider, ms: Date.now() - t0 };
  console.log(`sync ${toolkit}: fetched=${result.fetched} kept=${kept} dropped=${dropped} unchanged=${unchanged} overLimit=${overLimit} closed=${result.closed} provider=${provider} ${result.ms}ms`);
  return result;
}
