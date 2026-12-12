// Checks which AI provider a deployed environment uses: creates a throwaway verified user (aws-amplify skill:
// backend user create --email-verified), signs in through the real /login page, calls /api/ai/ping, deletes the user.
// Usage: node scripts/check-ai-ping.mjs <baseUrl> [env]   (AWS_PROFILE must reach the app's account)
import { chromium } from "playwright-core";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";

const [base, env = "preview"] = process.argv.slice(2);
if (!base) throw new Error("usage: check-ai-ping.mjs <baseUrl> [env]");
const email = `ping-${Date.now()}@example.com`;
const password = `Aa1!${randomBytes(12).toString("base64url")}`;
const aws = (args, input) => execFileSync("aws", ["amplifygen3", "backend", "user", ...args, "-e", env, "--email", email], { input, encoding: "utf8" }).trim();

console.log(aws(["create", "--email-verified"], password));
let ok = false;
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage();
  const signedOut = await page.request.get(`${base}/api/ai/ping`);
  console.log("GET /api/ai/ping signed out ->", signedOut.status());
  await page.goto(`${base}/login`, { waitUntil: "networkidle", timeout: 120_000 });
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await Promise.all([page.waitForURL(/\/(inbox|onboarding)/, { timeout: 120_000 }), page.click('button[type="submit"]')]);
  console.log("sign in ->", new URL(page.url()).pathname);
  const res = await page.request.get(`${base}/api/ai/ping`);
  const body = await res.text();
  console.log("GET /api/ai/ping signed in ->", res.status(), body);
  ok = res.ok() && JSON.parse(body).provider === "bedrock";
} finally {
  await browser.close();
  console.log(aws(["delete", "--yes"]));
}
console.log(ok ? "OK bedrock" : "FAIL");
process.exitCode = ok ? 0 : 1;
