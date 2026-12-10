// E2E demo flow (T-18 / T-33): /demo -> inbox -> card renders -> act -> item burns -> undo.
// Usage: node scripts/e2e-demo.mjs [baseUrl] [--mobile]
import { chromium } from "playwright-core";

const base = process.argv[2]?.startsWith("http") ? process.argv[2] : "http://localhost:3002";
const mobile = process.argv.includes("--mobile");
const browser = await chromium.launch({ channel: "msedge", headless: true });
const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const ok = (c, m) => { console.log(c ? "PASS" : "FAIL", m); if (!c) process.exitCode = 1; };

await page.goto(`${base}/demo`, { waitUntil: "networkidle", timeout: 120_000 });
ok(page.url().endsWith("/inbox"), "demo lands on /inbox");
await page.getByText("Demo: actions are simulated").waitFor();
ok(true, "demo banner shown");
const rows = page.locator(".ab-feedrow");
await rows.first().waitFor();
const before = await rows.count();
ok(before === 7, `7 seeded rows (got ${before})`);
if (mobile) await rows.first().click();
const approve = page.locator(".ab-detail").getByRole("button", { name: /^Approve/ });
await approve.waitFor({ timeout: 30_000 });
ok(true, "review card rendered from OpenUI Lang");
await page.screenshot({ path: `.shots/inbox${mobile ? "-mobile" : ""}.png` });
await approve.click();
await page.getByRole("button", { name: /^Yes,/ }).click();
await page.getByText(/PR approved \(simulated\)/).waitFor({ timeout: 10_000 });
ok(true, "approve -> simulated success toast");
await page.waitForTimeout(800);
ok((await rows.count()) === before - 1, "item burned from the feed");

// Reply card: edit draft, switch tone, send.
await rows.filter({ hasText: "Re: Contract terms" }).click();
await page.locator(".ab-detail").getByRole("button", { name: "friendly" }).click();
const draft = await page.locator(".ab-detail textarea").inputValue();
ok(draft.startsWith("Hi! Thanks"), "tone chip swaps the draft");
await page.screenshot({ path: `.shots/reply${mobile ? "-mobile" : ""}.png` });
await page.locator(".ab-detail").getByRole("button", { name: "Snooze" }).click({ timeout: 8000 });
await page.locator(".ab-detail").getByRole("button", { name: "1 hour" }).click();
await page.getByText(/Snoozed:/).waitFor();
ok(true, "snooze works");
await page.getByRole("button", { name: "Undo" }).dispatchEvent("click"); // dev-only OpenUI inspector button can overlap
await page.waitForTimeout(1500);
ok((await rows.filter({ hasText: "Re: Contract terms" }).count()) === 1, "undo brings it back");

// Ask
await page.locator(".ab-ask input").fill("What's urgent today?");
await page.locator(".ab-ask input").press("Enter");
await page.locator(".ab-detail").getByText("Start here").waitFor({ timeout: 30_000 });
ok(true, "Ask renders an OpenUI answer screen");
await page.screenshot({ path: `.shots/ask${mobile ? "-mobile" : ""}.png` });
ok(errors.length === 0, `no page errors ${errors.join(" | ")}`);
await browser.close();
