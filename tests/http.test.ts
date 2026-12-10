import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/auth", () => ({ getUser: vi.fn(async () => null) }));
vi.mock("@/server/actions", () => ({ ActionError: class ActionError extends Error { constructor(m: string, public status = 400) { super(m); } } }));

const { json, errorCode, rateLimited, withUser } = await import("@/server/http");

describe("API error shape", () => {
  it("adds a code to error bodies, by status", async () => {
    const r = json({ error: "Nope" }, 404);
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ error: "Nope", code: "not_found" });
    expect(r.headers.get("cache-control")).toBe("no-store");
  });
  it("keeps an explicit code and leaves success bodies alone", async () => {
    expect(await json({ error: "x", code: "custom" }, 400).json()).toEqual({ error: "x", code: "custom" });
    expect(await json({ ok: true }).json()).toEqual({ ok: true });
  });
  it("maps unknown statuses", () => {
    expect(errorCode(429)).toBe("rate_limited");
    expect(errorCode(418)).toBe("bad_request");
    expect(errorCode(599)).toBe("server_error");
  });
  it("withUser: signed out is a 401 JSON error", async () => {
    const h = withUser(async () => json({ ok: true }));
    const r = await h(new Request("http://x/api/items"));
    expect(r.status).toBe(401);
    expect(await r.json()).toEqual({ error: "Sign in first.", code: "unauthorized" });
  });
});

describe("rateLimited", () => {
  it("allows max calls per window, then returns seconds to wait", () => {
    const k = `t:${Math.random()}`;
    for (let i = 0; i < 3; i++) expect(rateLimited(k, 3, 60_000)).toBe(0);
    const wait = rateLimited(k, 3, 60_000);
    expect(wait).toBeGreaterThan(0);
    expect(wait).toBeLessThanOrEqual(60);
  });
});
