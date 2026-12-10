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

// Client-side navigation: a window marker survives sidebar clicks, so the page never fully reloads.
const backdrop = page.locator(".ab-sheet-backdrop");
if (await backdrop.isVisible().catch(() => false)) await backdrop.click({ position: { x: 10, y: 10 } });
await page.evaluate(() => { window.__abMarker = "kept"; });
const nav = page.locator('nav[aria-label="App"]');
const kept = () => page.evaluate(() => window.__abMarker === "kept");
async function go(name, path) {
  await nav.getByRole("link", { name }).click();
  await page.waitForURL((u) => u.pathname + u.search === path, { timeout: 60_000 });
  ok(await kept(), `sidebar -> ${path} without a full reload`);
}

// Activity heatmap
await go(/Activity/, "/activity");
await page.locator("button.ab-heat-cell.l4").first().waitFor({ timeout: 30_000 });
const cellsN = await page.locator(".ab-heat-grid .ab-heat-cell").count();
ok(cellsN === 52 * 7, `heatmap has 52 x 7 cells (got ${cellsN})`);
const total = Number(await page.getByTestId("activity-total").textContent());
ok(total > 100, `seeded demo activity total ${total}`);
const cell = page.locator("button.ab-heat-cell.l3").first();
const label = (await cell.getAttribute("aria-label")) ?? "";
ok(/^\d+ actions? on \w{3} \d{1,2} \w{3}$/.test(label), `cell aria-label "${label}"`);
await cell.click();
await page.waitForTimeout(200);
ok((await page.locator(".ab-log-row").count()) === Number(label.split(" ")[0]), "day list matches the clicked cell");
await cell.focus();
await page.keyboard.press("ArrowLeft");
ok(await page.evaluate(() => document.activeElement?.getAttribute("aria-pressed") === "true" && document.activeElement?.classList.contains("ab-heat-cell")), "arrow keys move between days");
await page.screenshot({ path: `.shots/activity${mobile ? "-mobile" : ""}.png` });

// Theme toggle: flips <html data-theme> and persists across navigation.
const toggle = page.locator(".ab-side-head button.ab-iconbtn");
const before0 = await page.evaluate(() => document.documentElement.dataset.theme);
await toggle.click();
const after0 = await page.evaluate(() => document.documentElement.dataset.theme);
ok(before0 !== after0 && (after0 === "dark" || after0 === "light"), `theme toggle ${before0} -> ${after0}`);
ok((await toggle.getAttribute("aria-pressed")) === String(after0 === "dark"), "toggle aria-pressed follows the theme");

// Connections: All apps catalogue (demo list), search, simulated connect and disconnect.
await go(/Connections/, "/connections");
ok((await page.evaluate(() => document.documentElement.dataset.theme)) === after0, "theme persists after navigation");
ok((await page.evaluate(() => localStorage.getItem("ab-theme"))) === after0, "theme saved in localStorage");
await page.getByRole("heading", { name: "All apps" }).waitFor();
await page.locator(".ab-apptile").first().waitFor();
ok((await page.locator(".ab-apptile").count()) === 21, "catalogue lists 21 demo apps (core three are above)");
await page.screenshot({ path: `.shots/connections-${after0}${mobile ? "-mobile" : ""}.png`, fullPage: true });
await page.getByLabel("Search apps").fill("crm");
await page.waitForFunction(() => document.querySelectorAll(".ab-apptile").length === 2, null, { timeout: 10_000 });
ok(true, "search filters the catalogue");
await page.getByLabel("Search apps").fill("notion");
const notion = page.locator('.ab-apptile[data-toolkit="notion"]');
await notion.waitFor();
await notion.getByRole("button", { name: "Connect" }).click();
await notion.getByText("Connected · no inbox actions yet").waitFor({ timeout: 10_000 });
ok(true, "connect Notion (simulated) -> Connected · no inbox actions yet");
if (!mobile) {
  await page.locator(".ab-side-apps").getByText("Notion").waitFor({ timeout: 10_000 });
  ok(true, "sidebar CONNECTED lists Notion after the core apps");
}
page.once("dialog", (d) => void d.accept());
await notion.getByRole("button", { name: "Disconnect" }).click();
await notion.getByRole("button", { name: "Connect" }).waitFor({ timeout: 10_000 });
ok(true, "disconnect Notion");
await page.getByLabel("Search apps").fill("sentry");
const sentry = page.locator('.ab-apptile[data-toolkit="sentry"]');
await sentry.waitFor();
ok((await sentry.getByRole("button", { name: "Needs setup" }).getAttribute("aria-disabled")) === "true", "API-key app shows Needs setup (disabled)");

await go(/Snoozed/, "/inbox?view=snoozed");
await page.getByRole("heading", { name: "Snoozed" }).waitFor();
await go(/Inbox/, "/inbox");
await page.getByRole("heading", { name: "Inbox" }).waitFor();
await toggle.click(); // back to the starting theme

// Sticky sidebar (desktop): pinned at full height under the banner, never scrolls itself.
if (!mobile) {
  // Make the page long enough to scroll, then scroll to the bottom.
  await page.evaluate(() => { const s = document.createElement("div"); s.id = "e2e-spacer"; s.style.height = "3000px"; document.querySelector(".ab-main").append(s); window.scrollTo(0, document.body.scrollHeight); });
  await page.waitForTimeout(200);
  const side = await page.evaluate(() => {
    const el = document.querySelector(".ab-sidebar");
    const r = el.getBoundingClientRect();
    return { top: r.top, h: r.height, vh: innerHeight, scrollY, overflow: el.scrollHeight - el.clientHeight };
  });
  ok(side.scrollY > 1000, `page scrolled (scrollY ${side.scrollY})`);
  ok(Math.abs(side.top - 32) <= 1 && Math.abs(side.h - (side.vh - 32)) <= 1, `sidebar pinned under banner (top ${side.top}, h ${side.h}, scrollY ${side.scrollY})`);
  ok(side.overflow <= 0, `sidebar content fits at 1440x1000 (overflow ${side.overflow})`);
  for (const [w, h] of [[1280, 720], [1366, 600]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(200);
    const o = await page.evaluate(() => { const el = document.querySelector(".ab-sidebar"); return el.scrollHeight - el.clientHeight; });
    ok(o <= 0, `sidebar content fits at ${w}x${h} (overflow ${o})`);
  }
}
ok(await kept(), "no full page reload during the whole navigation run");
ok(errors.length === 0, `no page errors ${errors.join(" | ")}`);
await browser.close();
