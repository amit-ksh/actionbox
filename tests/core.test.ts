import { describe, expect, it, vi } from "vitest";
import { createParser } from "@openuidev/lang-core";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => undefined, getAll: () => [] }) }));
vi.mock("@/server/db", () => ({ db: async () => { throw new Error("no db in unit tests"); } }));

import { ActionRequest, CardAction, OUTBOUND } from "@/lib/schemas";
import { bucketOf, snoozePresets } from "@/lib/feed";
import { demoItems, DEMO_IDS } from "@/server/demo/seed";
import { templateCard, lit } from "@/openui/templates";
import { serverLibrary } from "@/openui/server-library";
import { assertIdsMatch, ActionError } from "@/server/actions";
import { heuristic } from "@/server/classify";
import { fallbackAnswer } from "@/server/render-card";

describe("CardAction allow-list", () => {
  it("accepts a valid ApprovePR", () => {
    const r = ActionRequest.safeParse({ action: { type: "ApprovePR", params: { itemId: DEMO_IDS.review, owner: "acme", repo: "api", number: 412 } }, confirmed: true, idempotencyKey: "12345678" });
    expect(r.success).toBe(true);
  });
  it("rejects unknown action types and bad ids", () => {
    expect(CardAction.safeParse({ type: "DeleteRepo", params: { itemId: DEMO_IDS.review } }).success).toBe(false);
    expect(CardAction.safeParse({ type: "Dismiss", params: { itemId: "not-a-uuid" } }).success).toBe(false);
    expect(CardAction.safeParse({ type: "RequestChanges", params: { itemId: DEMO_IDS.review, owner: "a", repo: "b", number: 1, comment: "" } }).success).toBe(false);
  });
  it("marks sends as outbound", () => {
    expect(OUTBOUND.has("SendReply")).toBe(true);
    expect(OUTBOUND.has("Snooze")).toBe(false);
  });
});

describe("assertIdsMatch", () => {
  const items = demoItems();
  const review = items.find((i) => i.id === DEMO_IDS.review)!;
  const reply = items.find((i) => i.id === DEMO_IDS.contract)!;
  const conflict = items.find((i) => i.id === DEMO_IDS.conflict)!;
  it("passes when ids match the stored item", () => {
    expect(() => assertIdsMatch({ type: "ApprovePR", params: { itemId: review.id, owner: "acme", repo: "api", number: 412 } }, review)).not.toThrow();
    expect(() => assertIdsMatch({ type: "MoveEvent", params: { itemId: conflict.id, eventId: "demo-evt-sam", start: "x", end: "y" } }, conflict)).not.toThrow();
  });
  it("blocks a model that targets another repo, thread or event", () => {
    expect(() => assertIdsMatch({ type: "ApprovePR", params: { itemId: review.id, owner: "evil", repo: "api", number: 412 } }, review)).toThrow(ActionError);
    expect(() => assertIdsMatch({ type: "SendReply", params: { itemId: reply.id, threadId: "other", body: "hi" } }, reply)).toThrow(ActionError);
    expect(() => assertIdsMatch({ type: "RSVP", params: { itemId: conflict.id, eventId: "nope", response: "declined" } }, conflict)).toThrow(ActionError);
    expect(() => assertIdsMatch({ type: "ApprovePR", params: { itemId: reply.id, owner: "acme", repo: "api", number: 412 } }, reply)).toThrow(ActionError);
  });
});

describe("templates", () => {
  const parser = createParser(serverLibrary.toJSONSchema());
  for (const item of demoItems()) {
    it(`${item.type} template parses with no errors (${item.title})`, () => {
      const r = parser.parse(templateCard(item));
      expect(r.root).not.toBeNull();
      expect(r.meta.errors).toEqual([]);
      expect(r.meta.unresolved).toEqual([]);
    });
  }
  it("ask fallback parses", () => {
    const ask = createParser(serverLibrary.toJSONSchema(), "AnswerScreen");
    const r = ask.parse(fallbackAnswer("What's urgent today?", demoItems()));
    expect(r.meta.errors).toEqual([]);
  });
  it("lit escapes strings", () => {
    expect(lit('say "hi"\n')).toBe('"say \\"hi\\"\\n"');
  });
});

describe("feed buckets and snooze", () => {
  it("urgent goes to NOW", () => {
    expect(bucketOf(demoItems()[0])).toBe("NOW");
  });
  it("snooze presets are in the future", () => {
    for (const p of snoozePresets()) expect(Date.parse(p.until)).toBeGreaterThan(Date.now());
  });
});

describe("heuristic classifier", () => {
  it("keeps a review request and drops a hint-less newsletter", () => {
    const pr = heuristic({ source: "github", externalId: "a/b#1", title: "Fix", body: "", url: "https://github.com/a/b/pull/1", people: ["m"], at: new Date().toISOString(), hint: "review_requested", meta: { owner: "a", repo: "b", number: 1, author: "m" } });
    expect(pr.isAction).toBe(true);
    expect(pr.type).toBe("review_requested");
    const news = heuristic({ source: "gmail", externalId: "t", title: "Weekly digest", body: "unsubscribe", url: "https://mail.google.com/", people: ["news@x.com"], at: new Date().toISOString(), meta: {} });
    expect(news.isAction).toBe(false);
  });
});
