import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/db", () => ({ db: vi.fn() }));
const { LIMITS, periodStart, checkoutConfig, paddleEnv } = await import("@/server/billing");

describe("billing", () => {
  it("matches the pricing table and Pro is above Free on every metric", () => {
    expect(LIMITS.free).toEqual({ items: 24, ask: 10, compose: 7 });
    expect(LIMITS.pro).toEqual({ items: 1000, ask: 83, compose: 63 });
    for (const m of ["items", "ask", "compose"] as const) expect(LIMITS.pro[m]).toBeGreaterThan(LIMITS.free[m]);
  });

  it("counts usage per UTC calendar month", () => {
    expect(periodStart(new Date("2026-12-31T23:59:59Z")).toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(periodStart(new Date("2027-01-01T00:00:00Z")).toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("only offers checkout when the token and both prices are set, sandbox unless told otherwise", () => {
    vi.stubEnv("PADDLE_CLIENT_TOKEN", "test_x");
    vi.stubEnv("PADDLE_PRICE_MONTHLY", "pri_m");
    vi.stubEnv("PADDLE_PRICE_ANNUAL", "");
    expect(checkoutConfig()).toBeNull();
    vi.stubEnv("PADDLE_PRICE_ANNUAL", "pri_a");
    expect(checkoutConfig()).toEqual({ token: "test_x", env: "sandbox", prices: { monthly: "pri_m", annual: "pri_a" } });
    vi.stubEnv("PADDLE_ENV", "production");
    expect(paddleEnv()).toBe("production");
    vi.unstubAllEnvs();
  });
});
