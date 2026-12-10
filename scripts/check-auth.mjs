// T-04 acceptance: sign up, sign out, sign in through the real pages. Creates one throwaway test user.
// Usage: node scripts/check-auth.mjs [baseUrl]   (local stack or preview only, never production)
import { chromium } from "playwright-core";
import { randomBytes } from "node:crypto";

const base = process.argv[2] ?? "http://localhost:3002";
const email = `check-${Date.now()}@example.com`;
const password = randomBytes(12).toString("base64url");
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage();
const step = (s) => console.log(s, "->", new URL(page.url()).pathname);

await page.goto(`${base}/login?mode=signup`, { waitUntil: "networkidle", timeout: 120_000 });
await page.fill('input[name="name"]', "Check User");
await page.fill('input[name="email"]', email);
await page.fill('input[name="password"]', password);
await Promise.all([page.waitForURL(/\/(inbox|onboarding)/, { timeout: 120_000 }), page.click('button[type="submit"]')]);
step("sign up");
const signedUp = /\/(inbox|onboarding)/.test(page.url());

await page.goto(`${base}/inbox`, { waitUntil: "networkidle" });
step("reload while signed in");
await Promise.all([page.waitForURL(/\/login/, { timeout: 60_000 }), page.getByRole("button", { name: "Sign out" }).click()]);
step("sign out");
await page.goto(`${base}/inbox`);
step("inbox while signed out");
const blocked = page.url().includes("/login");

await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await page.fill('input[name="email"]', email);
await page.fill('input[name="password"]', password);
await Promise.all([page.waitForURL(/\/(inbox|onboarding)/, { timeout: 120_000 }), page.click('button[type="submit"]')]);
step("sign in");
const signedIn = /\/(inbox|onboarding)/.test(page.url());
await browser.close();
console.log("test user:", email);
console.log({ signedUp, blocked, signedIn }, signedUp && blocked && signedIn ? "OK" : "FAIL");
process.exitCode = signedUp && blocked && signedIn ? 0 : 1;
