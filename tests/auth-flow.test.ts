import { describe, expect, it } from "vitest";
import { authMessage, decodePending, encodePending, initials, isReservedEmailDomain, requestOrigin, resendWaitSeconds } from "@/lib/auth-flow";

const h = (o: Record<string, string>) => ({ get: (k: string) => o[k.toLowerCase()] ?? null });

describe("pending email cookie", () => {
  it("round-trips", () => {
    const p = { email: "a@b.co", sentAt: 1_700_000_000_000, kind: "verify" as const, unverified: true };
    expect(decodePending(encodePending(p))).toEqual(p);
    expect(decodePending(encodePending({ email: "a@b.co", sentAt: 5, kind: "reset" }))).toEqual({ email: "a@b.co", sentAt: 5, kind: "reset" });
  });
  it("rejects junk", () => {
    for (const raw of [undefined, "", "{", "null", '{"e":"nope","t":1,"k":"verify"}', '{"e":"a@b.co","t":"x","k":"verify"}', '{"e":"a@b.co","t":1,"k":"other"}']) {
      expect(decodePending(raw)).toBeNull();
    }
  });
});

describe("resendWaitSeconds", () => {
  it("counts down the 60 s window and clamps", () => {
    expect(resendWaitSeconds(0, 0)).toBe(60);
    expect(resendWaitSeconds(0, 59_001)).toBe(1);
    expect(resendWaitSeconds(0, 60_000)).toBe(0);
    expect(resendWaitSeconds(0, 999_999)).toBe(0);
    expect(resendWaitSeconds(10_000_000, 0)).toBe(60); // clock skew: never more than the window
  });
});

describe("isReservedEmailDomain", () => {
  it("refuses documentation and test domains", () => {
    for (const e of ["a@example.com", "a@EXAMPLE.org", "a@example.net", "a@mail.example.com", "a@foo.test", "a@x.invalid", "a@box.localhost", "a@printer.local", "a@site.example"]) {
      expect(isReservedEmailDomain(e)).toBe(true);
    }
  });
  it("accepts real domains", () => {
    for (const e of ["a@gmail.com", "a@examples.com", "a@myexample.com", "a@testing.io", "a@actionbox.dev"]) {
      expect(isReservedEmailDomain(e)).toBe(false);
    }
  });
});

describe("initials", () => {
  it("uses first and last words of the name", () => {
    expect(initials("Ada Lovelace")).toBe("AL");
    expect(initials("  mary ann  smith ")).toBe("MS");
    expect(initials("Zoë")).toBe("ZO");
  });
  it("falls back to the email, then ?", () => {
    expect(initials("", "kevin.s@x.io")).toBe("KE");
    expect(initials(null, null)).toBe("?");
    expect(initials("🙂", "")).toBe("?");
  });
});

describe("authMessage", () => {
  it("maps backend codes and falls back", () => {
    expect(authMessage("INVALID_EMAIL_OR_PASSWORD")).toMatch(/don't match/);
    expect(authMessage("over_request_rate_limit")).toMatch(/Wait a minute/);
    expect(authMessage("429")).toMatch(/Wait a minute/);
    expect(authMessage("SOMETHING_NEW", "fallback")).toBe("fallback");
    expect(authMessage(null)).toBeNull();
  });
});

describe("requestOrigin", () => {
  it("prefers the Origin header", () => {
    expect(requestOrigin(h({ origin: "https://main.d1.amplifyapp.com", host: "x" }))).toBe("https://main.d1.amplifyapp.com");
  });
  it("builds from forwarded host and proto", () => {
    expect(requestOrigin(h({ "x-forwarded-host": "app.example.org", "x-forwarded-proto": "https" }))).toBe("https://app.example.org");
    expect(requestOrigin(h({ host: "localhost:3002" }))).toBe("http://localhost:3002");
  });
  it("ignores malformed values and uses the fallback", () => {
    expect(requestOrigin(h({ origin: "null", host: "bad host/" }), "https://fallback.dev/x")).toBe("https://fallback.dev");
    expect(requestOrigin(h({}))).toBeNull();
  });
});
