// CSP check: every page sends a nonce-based CSP with no 'unsafe-inline' in script-src, and the browser logs no CSP violation.
// Usage: node scripts/e2e-csp.mjs [baseUrl] [--mobile] [--dev]
import { chromium } from "playwright-core";

const base = process.argv[2]?.startsWith("http") ? process.argv[2] : "http://localhost:3002";
const mobile = process.argv.includes("--mobile");
const devMode = process.argv.includes("--dev"); // next dev keeps 'unsafe-eval' for React's debugging
const browser = await chromium.launch({ channel: "msedge", headless: true });
const ctxOpts = mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 1000 } };
const ok = (c, m) => { console.log(c ? "PASS" : "FAIL", m); if (!c) process.exitCode = 1; };
const violations = [];
const errors = [];

function watch(page) {
  page.on("console", (m) => { const t = m.text(); if (/Content Security Policy|Refused to/i.test(t)) violations.push(`${page.url()}: ${t}`); });
  page.on("pageerror", (e) => errors.push(e.message));
}

const nonces = new Set();
function checkCsp(res, label) {
  const csp = res?.headers()["content-security-policy"] ?? "";
  const script = csp.split(";").map((d) => d.trim()).find((d) => d.startsWith("script-src")) ?? "";
  const nonce = /'nonce-([A-Za-z0-9+/=]+)'/.exec(script)?.[1];
  ok(Boolean(nonce) && script.includes("'strict-dynamic'"), `${label}: CSP script-src has a nonce and 'strict-dynamic'`);
  ok(!script.includes("'unsafe-inline'"), `${label}: script-src has no 'unsafe-inline'`);
  if (!devMode) ok(!script.includes("'unsafe-eval'"), `${label}: script-src has no 'unsafe-eval'`);
  ok(!nonces.has(nonce), `${label}: nonce is fresh`);
  nonces.add(nonce);
  return nonce;
}

async function inlineScriptsCarry(page, nonce, label) {
  // Browsers hide the nonce attribute after parsing; `el.nonce` still holds it.
  const bad = await page.evaluate((n) => [...document.querySelectorAll("script")].filter((s) => !s.src && s.textContent.trim() && s.nonce !== n).length, nonce);
  ok(bad === 0, `${label}: every inline <script> carries the nonce (${bad} without)`);
  const handlers = await page.evaluate(() => [...document.querySelectorAll("*")].filter((el) => [...el.attributes].some((a) => /^on[a-z]+$/.test(a.name))).length);
  ok(handlers === 0, `${label}: no inline event-handler attributes (${handlers})`);
}

// 1) Landing and sign-in (signed-out context).
{
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  watch(page);
  let res = await page.goto(`${base}/`, { waitUntil: "networkidle", timeout: 120_000 });
  let n = checkCsp(res, "/");
  await inlineScriptsCarry(page, n, "/");
  ok(Boolean(await page.evaluate(() => document.documentElement.dataset.theme)), "/: theme script ran before paint");
  const burn = page.locator("[data-burn-toggle]");
  if (await burn.count()) {
    await burn.first().click();
    ok((await burn.first().getAttribute("aria-pressed")) === "true", "/: burn toggle works (client component, no inline handler)");
  }

  res = await page.goto(`${base}/login`, { waitUntil: "networkidle" });
  n = checkCsp(res, "/login");
  await inlineScriptsCarry(page, n, "/login");
  await page.getByLabel("Email").fill(`csp-check-${Date.now()}@example.invalid`);
  await page.getByLabel("Password").fill("not-a-real-password-1");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/login\?error=/, { timeout: 30_000 }).catch(() => undefined);
  await page.locator(".ab-callout-warn[role=alert]").waitFor({ timeout: 10_000 }).catch(() => undefined);
  ok(page.url().includes("/login?error=") && (await page.locator(".ab-callout-warn[role=alert]").count()) === 1, `/login: sign-in form posts and returns an error message (${new URL(page.url()).search})`);
  for (const path of ["/login?mode=signup", "/login?mode=forgot", "/verified", "/reset-password?token=x"]) {
    const r = await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
    await inlineScriptsCarry(page, checkCsp(r, path), path);
  }
  await ctx.close();
}

// 2) Demo app pages.
{
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  watch(page);
  const pageRes = [];
  page.on("response", (r) => { if (r.request().resourceType() === "document") pageRes.push(r); });
  await page.goto(`${base}/demo`, { waitUntil: "networkidle", timeout: 120_000 });
  ok(page.url().endsWith("/inbox"), "/demo lands on /inbox");
  let n = checkCsp(pageRes.at(-1), "/inbox");
  await inlineScriptsCarry(page, n, "/inbox");
  const rows = page.locator(".ab-feedrow");
  await rows.first().waitFor();
  if (mobile) await rows.first().click();
  await page.locator(".ab-detail").getByRole("button", { name: /^Approve/ }).waitFor({ timeout: 30_000 });
  ok(true, "/inbox: OpenUI card rendered");

  for (const path of ["/activity", "/connections", "/ask?q=What%27s%20urgent%20today%3F"]) {
    const res = await page.goto(`${base}${path}`, { waitUntil: "networkidle", timeout: 120_000 });
    n = checkCsp(res, path);
    await inlineScriptsCarry(page, n, path);
  }
  await page.getByText("Start here").first().waitFor({ timeout: 30_000 });
  ok(true, "/ask: OpenUI answer rendered");

  // Client-side navigation after a full load still works under the policy.
  await page.goto(`${base}/inbox`, { waitUntil: "networkidle" });
  if (mobile) await page.locator(".ab-mhead .ab-menubtn").click(); // phones: sidebar links live in the drawer
  await page.locator('nav[aria-label="App"]').getByRole("link", { name: /Activity/ }).click();
  await page.waitForURL((u) => u.pathname === "/activity", { timeout: 60_000 });
  await page.locator("button.ab-heat-cell").first().waitFor({ timeout: 30_000 });
  ok(true, "client-side navigation /inbox -> /activity");

  if (base.startsWith("https://")) {
    const sw = await page.evaluate(() => Promise.race([navigator.serviceWorker.ready.then((r) => r.active?.state ?? "none"), new Promise((r) => setTimeout(() => r("timeout"), 10_000))]));
    ok(sw === "activated", `service worker registers (${sw})`);
  }
  await ctx.close();
}

ok(violations.length === 0, `no CSP violations in the console${violations.length ? ":\n  " + violations.join("\n  ") : ""}`);
ok(errors.length === 0, `no page errors ${errors.join(" | ")}`);
await browser.close();
