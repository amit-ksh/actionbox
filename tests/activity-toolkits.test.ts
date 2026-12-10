import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => undefined, getAll: () => [] }) }));
vi.mock("@/server/db", () => ({ db: async () => { throw new Error("no db in unit tests"); } }));

import { buildHeatmap, cellLabel, countByDay, dayKey, defaultDay, levelFor, mondayOf } from "@/lib/activity";
import { DEMO_CATALOGUE, isCore, pageOf, prettySlug, ToolkitSlug } from "@/lib/toolkits";
import { toApp } from "@/server/catalogue";
import { getActivity } from "@/server/activity";

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).toISOString();

describe("heatmap levels", () => {
  it("is 0 for no activity", () => {
    expect(levelFor(0, 10)).toBe(0);
    expect(levelFor(0, 0)).toBe(0);
  });
  it("maps small counts one to one when the busiest day is 4 or less", () => {
    expect([1, 2, 3, 4].map((n) => levelFor(n, 4))).toEqual([1, 2, 3, 4]);
    expect(levelFor(2, 2)).toBe(2);
  });
  it("scales against the busiest day and never drops a non-zero day to 0", () => {
    expect(levelFor(1, 20)).toBe(1);
    expect(levelFor(10, 20)).toBe(2);
    expect(levelFor(11, 20)).toBe(3);
    expect(levelFor(20, 20)).toBe(4);
  });
});

describe("heatmap bucketing", () => {
  const now = new Date(2026, 11, 10, 15); // Thu 10 Dec 2026
  it("buckets by local day", () => {
    const m = countByDay([at(2026, 12, 10, 0), at(2026, 12, 10, 23), at(2026, 12, 9), "nope"]);
    expect(m.get("2026-12-10")).toBe(2);
    expect(m.get("2026-12-09")).toBe(1);
    expect(m.size).toBe(2);
  });
  it("builds 52 Monday-first weeks ending with the current week", () => {
    const h = buildHeatmap([], now);
    expect(h.weeks).toHaveLength(52);
    expect(h.weeks.every((w) => w.length === 7)).toBe(true);
    expect(h.weeks[0][0].date.getDay()).toBe(1);
    const last = h.weeks.at(-1)!;
    expect(last[0].key).toBe(dayKey(mondayOf(now)));
    expect(last[3].key).toBe("2026-12-10");
    expect(last[3].future).toBe(false);
    expect(last[4].future).toBe(true);
    expect(last.slice(4).every((c) => c.future)).toBe(true);
  });
  it("totals, counts active days, sets levels and ignores days outside the window", () => {
    const h = buildHeatmap([at(2026, 12, 10), at(2026, 12, 10), at(2026, 12, 8), at(2024, 1, 1)], now);
    expect(h.total).toBe(3);
    expect(h.activeDays).toBe(2);
    expect(h.max).toBe(2);
    const cells = h.weeks.flat();
    expect(cells.find((c) => c.key === "2026-12-10")?.level).toBe(2);
    expect(cells.find((c) => c.key === "2026-12-08")?.level).toBe(1);
  });
  it("labels months over the week holding the 1st", () => {
    const h = buildHeatmap([], now);
    const dec = h.months.find((m) => m.label === "Dec");
    expect(dec).toBeDefined();
    expect(h.weeks[dec!.col].some((c) => c.key === "2026-12-01")).toBe(true);
    for (let i = 1; i < h.months.length; i++) expect(h.months[i].col - h.months[i - 1].col).toBeGreaterThanOrEqual(3);
  });
  it("defaults to today when active, else the most recent active day", () => {
    expect(defaultDay(buildHeatmap([at(2026, 12, 10)], now))).toBe("2026-12-10");
    expect(defaultDay(buildHeatmap([at(2026, 12, 3), at(2026, 11, 2)], now))).toBe("2026-12-03");
    expect(defaultDay(buildHeatmap([], now))).toBe("2026-12-10");
  });
  it("writes accessible cell labels", () => {
    expect(cellLabel(3, new Date(2026, 11, 10))).toBe("3 actions on Thu 10 Dec");
    expect(cellLabel(1, new Date(2026, 11, 10))).toBe("1 action on Thu 10 Dec");
    expect(cellLabel(0, new Date(2026, 11, 10))).toBe("No actions on Thu 10 Dec");
  });
});

describe("demo activity", () => {
  it("is deterministic and spread over the year", async () => {
    const now = new Date(2026, 11, 10, 15);
    const a = await getActivity({ id: "demo", demo: true }, now);
    const b = await getActivity({ id: "demo", demo: true }, now);
    expect(a.entries.map((e) => e.id)).toEqual(b.entries.map((e) => e.id));
    const h = buildHeatmap(a.entries.map((e) => e.at), now);
    expect(h.activeDays).toBeGreaterThan(150);
    expect(h.weeks.flat().some((c) => c.level === 4)).toBe(true);
    expect(a.entries.every((e) => e.label && e.toolkit)).toBe(true);
  });
});

describe("toolkit slug validation", () => {
  it("accepts Composio-style slugs", () => {
    for (const s of ["gmail", "googlecalendar", "microsoft_teams", "x2", "a".repeat(60)]) expect(ToolkitSlug.safeParse(s).success).toBe(true);
  });
  it("rejects anything else", () => {
    for (const s of ["", "a", "Gmail", "my-app", "../etc", "slack ", "a".repeat(61), "drop;table"]) expect(ToolkitSlug.safeParse(s).success).toBe(false);
    expect(ToolkitSlug.safeParse(42).success).toBe(false);
  });
  it("knows the core three", () => {
    expect(isCore("gmail") && isCore("github") && isCore("googlecalendar")).toBe(true);
    expect(isCore("slack")).toBe(false);
  });
  it("maps catalogue entries: managed OAuth connects, API-key and no-auth apps need setup, bad slugs dropped", () => {
    expect(toApp({ slug: "notion", name: "Notion", meta: { categories: [{ name: "productivity" }] }, composioManagedAuthSchemes: ["OAUTH2"], authSchemes: ["OAUTH2", "API_KEY"] }))
      .toEqual({ slug: "notion", name: "Notion", category: "productivity", managed: true, reason: undefined });
    const key = toApp({ slug: "tavily", name: "Tavily", composioManagedAuthSchemes: [], authSchemes: ["API_KEY"] })!;
    expect(key.managed).toBe(false);
    expect(key.reason).toMatch(/API key/);
    expect(toApp({ slug: "composio", name: "Composio", noAuth: true, composioManagedAuthSchemes: [] })!.managed).toBe(false);
    expect(toApp({ slug: "Bad-Slug", name: "x" })).toBeNull();
  });
  it("pages and searches the catalogue without the core apps", () => {
    const p1 = pageOf(DEMO_CATALOGUE, "", 1, 10);
    expect(p1.total).toBe(DEMO_CATALOGUE.length - 3);
    expect(p1.items.some((a) => isCore(a.slug))).toBe(false);
    expect(p1.pages).toBe(3);
    expect(pageOf(DEMO_CATALOGUE, "", 99, 10).page).toBe(3);
    expect(pageOf(DEMO_CATALOGUE, "crm", 1).items.map((a) => a.slug).sort()).toEqual(["hubspot", "salesforce"]);
    expect(pageOf(DEMO_CATALOGUE, "zzz", 1)).toMatchObject({ total: 0, pages: 1, page: 1 });
    expect(DEMO_CATALOGUE.every((a) => ToolkitSlug.safeParse(a.slug).success)).toBe(true);
    expect(prettySlug("microsoft_teams")).toBe("Microsoft Teams");
  });
});
