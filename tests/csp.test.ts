import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { buildCsp, config, proxy } from "@/proxy";

const scriptSrc = (csp: string) => csp.split(";").map((d) => d.trim()).find((d) => d.startsWith("script-src")) ?? "";

describe("CSP proxy", () => {
  it("script-src uses a nonce and strict-dynamic, never 'unsafe-inline'", () => {
    const s = scriptSrc(buildCsp("abc123"));
    expect(s).toContain("'nonce-abc123'");
    expect(s).toContain("'strict-dynamic'");
    expect(s).not.toContain("'unsafe-inline'");
  });

  it("locks down objects, framing, base and forms", () => {
    const csp = buildCsp("n");
    for (const d of ["object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "upgrade-insecure-requests"]) expect(csp).toContain(d);
    expect(buildCsp("n", { secure: false })).not.toContain("upgrade-insecure-requests");
  });

  it("lets only Paddle's checkout frame in (no other frames)", () => {
    const frame = buildCsp("n").split(";").map((d) => d.trim()).find((d) => d.startsWith("frame-src"));
    expect(frame).toBe("frame-src https://*.paddle.com");
  });

  it("sets a fresh nonce per request on the response and the request", () => {
    const a = proxy(new NextRequest("https://example.test/inbox"));
    const b = proxy(new NextRequest("https://example.test/inbox"));
    const na = /'nonce-([^']+)'/.exec(a.headers.get("content-security-policy") ?? "")?.[1];
    const nb = /'nonce-([^']+)'/.exec(b.headers.get("content-security-policy") ?? "")?.[1];
    expect(na).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(na).not.toBe(nb);
    expect(a.headers.get("x-middleware-request-x-nonce")).toBe(na);
  });

  it("matcher skips API routes, static assets and the service worker", () => {
    const re = new RegExp(`^${config.matcher[0].source}$`);
    for (const p of ["/", "/inbox", "/ask", "/login", "/offline"]) expect(re.test(p), p).toBe(true);
    for (const p of ["/api/items", "/_next/static/chunks/a.js", "/_next/image", "/favicon.ico", "/icons/mark.svg", "/sw.js", "/manifest.webmanifest"]) expect(re.test(p), p).toBe(false);
  });
});
