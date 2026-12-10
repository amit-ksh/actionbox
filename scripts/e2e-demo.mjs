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
const menuBtn = page.locator(".ab-mhead .ab-menubtn");
async function go(name, path) {
  if (mobile) await menuBtn.click(); // phones: the sidebar is a drawer behind the hamburger
  await nav.getByRole("link", { name }).click();
  await page.waitForURL((u) => u.pathname + u.search === path, { timeout: 60_000 });
  ok(await kept(), `sidebar -> ${path} without a full reload`);
  if (mobile) ok((await menuBtn.getAttribute("aria-expanded")) === "false", `drawer closes after the link tap (${path})`);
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
const toggle = page.locator('button.ab-iconbtn[aria-label^="Switch to"]:visible').first();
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

// ---------- Mobile layout, hamburger drawer, error / loading states (owner, 2026-12-10). Desktop run only. ----------
if (!mobile) {
  const phone = (w) => ({ viewport: { width: w, height: 800 }, hasTouch: true, isMobile: true });
  const overflow = (p) => p.evaluate(() => ({ sw: document.scrollingElement.scrollWidth, vw: innerWidth }));

  // No horizontal scroll on any demo page (and /login signed out) at 360 / 390 / 768.
  for (const w of [360, 390, 768]) {
    const c = await browser.newContext(phone(w));
    const p = await c.newPage();
    await p.goto(`${base}/demo`, { waitUntil: "networkidle", timeout: 120_000 });
    for (const path of ["/inbox", "/activity", "/connections", "/ask", "/onboarding"]) {
      await p.goto(`${base}${path}`, { waitUntil: "networkidle", timeout: 120_000 });
      await p.waitForTimeout(400);
      const o = await overflow(p);
      ok(o.sw <= o.vw, `${w}px ${path}: no horizontal scroll (scrollWidth ${o.sw} <= ${o.vw})`);
    }
    // Catalogue collapses to 1 column on phones, 2 on tablets.
    await p.goto(`${base}/connections`, { waitUntil: "networkidle" });
    await p.locator(".ab-apptile").first().waitFor();
    const cols = await p.evaluate(() => getComputedStyle(document.querySelector(".ab-catalogue")).gridTemplateColumns.split(" ").length);
    ok(cols === (w <= 520 ? 1 : 2), `${w}px catalogue has ${cols} column(s)`);
    // Heatmap scrolls inside its own container with the latest weeks in view.
    await p.goto(`${base}/activity`, { waitUntil: "networkidle" });
    await p.locator("button.ab-heat-cell.l4").first().waitFor();
    await p.waitForTimeout(200);
    const heat = await p.evaluate(() => { const s = document.querySelector(".ab-heat-scroll"); return { sw: s.scrollWidth, cw: s.clientWidth, left: s.scrollLeft, overflowX: getComputedStyle(s).overflowX }; });
    if (heat.sw > heat.cw) ok(heat.overflowX === "auto" && heat.left >= heat.sw - heat.cw - 2, `${w}px heatmap scrolls in its container, latest weeks visible (scrollLeft ${heat.left}/${heat.sw - heat.cw})`);
    else ok(true, `${w}px heatmap fits without scrolling`);
    await c.close();
    const anon = await browser.newContext(phone(w));
    const lp = await anon.newPage();
    await lp.goto(`${base}/login`, { waitUntil: "networkidle" });
    const lo = await overflow(lp);
    ok(lo.sw <= lo.vw, `${w}px /login: no horizontal scroll (scrollWidth ${lo.sw} <= ${lo.vw})`);
    await anon.close();
  }

  // Hamburger drawer at 390px.
  {
    const c = await browser.newContext(phone(390));
    const p = await c.newPage();
    await p.goto(`${base}/demo`, { waitUntil: "networkidle", timeout: 120_000 });
    const btn = p.locator(".ab-mhead .ab-menubtn");
    const drawer = p.locator("#ab-drawer");
    ok(await btn.isVisible(), "app: hamburger in the mobile header");
    ok(await p.locator('.ab-mhead button[aria-label^="Switch to"]').isVisible(), "app: theme toggle in the mobile header");
    ok((await btn.getAttribute("aria-expanded")) === "false" && (await btn.getAttribute("aria-controls")) === "ab-drawer" && (await btn.getAttribute("aria-label")) === "Open menu", "app: closed menu button has aria-expanded=false, aria-controls, \"Open menu\"");
    const box = await btn.boundingBox();
    ok(box.width >= 44 && box.height >= 44, `app: menu button is ${box.width}x${box.height} (>= 44)`);
    ok(!(await drawer.isVisible()), "app: drawer hidden while closed");
    await btn.click();
    await p.waitForTimeout(350);
    ok((await btn.getAttribute("aria-expanded")) === "true" && (await btn.getAttribute("aria-label")) === "Close menu", "app: click opens (aria-expanded=true, \"Close menu\")");
    ok(await drawer.isVisible(), "app: drawer visible");
    ok(await p.evaluate(() => document.getElementById("ab-drawer").contains(document.activeElement)), "app: focus moves into the drawer");
    ok(await p.evaluate(() => document.documentElement.classList.contains("ab-scroll-lock") && getComputedStyle(document.body).overflow === "hidden"), "app: body scroll locked while open");
    for (let i = 0; i < 25; i++) await p.keyboard.press("Tab");
    ok(await p.evaluate(() => document.getElementById("ab-drawer").contains(document.activeElement) || document.activeElement.classList.contains("ab-menubtn")), "app: Tab stays inside the drawer (focus trap)");
    await p.keyboard.press("Escape");
    await p.waitForTimeout(350);
    ok((await btn.getAttribute("aria-expanded")) === "false" && !(await drawer.isVisible()), "app: Escape closes the drawer");
    ok(await p.evaluate(() => document.activeElement?.classList.contains("ab-menubtn")), "app: focus returns to the menu button");
    ok(await p.evaluate(() => !document.documentElement.classList.contains("ab-scroll-lock")), "app: scroll unlocked after close");
    await btn.click();
    await p.waitForTimeout(350);
    await p.mouse.click(380, 600); // outside the 320px drawer
    await p.waitForTimeout(350);
    ok((await btn.getAttribute("aria-expanded")) === "false", "app: tap outside closes the drawer");
    // Card opens as a bottom sheet.
    await p.locator(".ab-feedrow").first().click();
    await p.waitForTimeout(400);
    const sheet = await p.evaluate(() => { const d = document.querySelector(".ab-detail"); const r = d.getBoundingClientRect(); return { open: d.classList.contains("is-open"), bottom: Math.round(r.bottom), vh: innerHeight, pos: getComputedStyle(d).position }; });
    ok(sheet.open && sheet.pos === "fixed" && Math.abs(sheet.bottom - sheet.vh) <= 1, `app: card opens as a bottom sheet (bottom ${sheet.bottom} / ${sheet.vh})`);
    await c.close();
  }

  // 404 page.
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await c.newPage();
    const res = await p.goto(`${base}/this-page-does-not-exist`, { waitUntil: "networkidle" });
    ok(res.status() === 404, `unknown URL returns 404 (got ${res.status()})`);
    ok(await p.getByRole("heading", { name: "Nothing to burn here." }).isVisible(), "404 page shows \"Nothing to burn here.\"");
    ok((await p.locator('a[href="/inbox"]').count()) > 0 && (await p.locator('a[href="/"]').count()) > 0, "404 page links to / and /inbox");
    ok(await p.evaluate(() => document.activeElement?.tagName === "H1"), "404 page focuses its heading");
    await c.close();
  }

  // API failures and slow responses (Playwright routes).
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const p = await c.newPage();
    await p.goto(`${base}/demo`, { waitUntil: "networkidle", timeout: 120_000 });
    await p.locator(".ab-feedrow").first().waitFor();
    // Inbox feed: 500 -> error state with Retry -> recovers.
    // Service workers off: Playwright routes do not see requests a service worker makes (the PWA SW on https).
    const c2 = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
    await c2.addCookies(await c.cookies());
    const p2 = await c2.newPage();
    await p2.route("**/api/items", (r) => r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "Something went wrong. Try again.", code: "server_error" }) }));
    await p2.goto(`${base}/inbox`, { waitUntil: "domcontentloaded" });
    const alert = p2.getByRole("alert").filter({ hasText: "Couldn't load your inbox." });
    await alert.waitFor({ timeout: 20_000 });
    ok(true, "inbox: /api/items 500 shows the error state (role=alert)");
    await p2.unroute("**/api/items");
    await alert.getByRole("button", { name: "Retry" }).click();
    await p2.locator(".ab-feedrow").first().waitFor({ timeout: 20_000 });
    ok(!(await alert.isVisible()), "inbox: Retry recovers the feed");
    // Card pane: slow stream -> skeleton; failed stream -> template with "Showing a simple version".
    await p2.route("**/api/cards/**", async (r) => { await new Promise((x) => setTimeout(x, 2500)); await r.continue(); });
    await p2.locator(".ab-feedrow").nth(2).click();
    await p2.locator('.ab-detail [aria-label="Building the card"][aria-busy="true"]').waitFor({ timeout: 2000 });
    ok(true, "card pane: slow /api/cards shows the skeleton (aria-busy)");
    await p2.locator(".ab-detail .ab-card-actions").first().waitFor({ timeout: 15_000 });
    ok(true, "card pane: the card renders after the slow response");
    await p2.unroute("**/api/cards/**");
    await p2.route("**/api/cards/**", (r) => r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "x", code: "server_error" }) }));
    await p2.locator(".ab-feedrow").nth(3).click();
    await p2.getByTestId("simple-note").waitFor({ timeout: 10_000 });
    ok(await p2.locator(".ab-detail .ab-card-actions").first().isVisible(), "card pane: failed stream falls back to the template card with \"Showing a simple version\"");
    await p2.unroute("**/api/cards/**");
    // Ask: 429 -> rate-limit message with Retry -> recovers.
    await p2.route("**/api/ask", (r) => r.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "Too many", code: "rate_limited" }) }));
    await p2.locator(".ab-ask input").fill("What's urgent today?");
    await p2.locator(".ab-ask input").press("Enter");
    const rate = p2.getByRole("alert").filter({ hasText: "Too many questions" });
    await rate.waitFor({ timeout: 10_000 });
    ok(true, "ask: 429 shows the rate-limit message");
    await p2.unroute("**/api/ask");
    await rate.getByRole("button", { name: "Retry" }).click();
    await p2.locator(".ab-detail").getByText("Start here").waitFor({ timeout: 30_000 });
    ok(true, "ask: Retry recovers the answer");
    // Offline: chip shown and card actions disabled.
    await p2.getByRole("button", { name: "Back to the card" }).click();
    await c2.setOffline(true);
    await p2.getByText("Offline", { exact: true }).waitFor({ timeout: 5000 });
    const disabled = await p2.evaluate(() => [...document.querySelectorAll(".ab-detail .ab-card-actions button")].every((b) => b.matches(":disabled")));
    ok(disabled, "offline: Offline chip shown and card actions disabled");
    await c2.setOffline(false);
    // 401 from any /api call: one redirect to /login, no loop.
    let logins = 0;
    await p2.route("**/login*", (r) => { if (r.request().resourceType() === "document") { logins++; return r.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>login stub</title><h1>login</h1>" }); } return r.continue(); });
    await p2.route("**/api/items", (r) => r.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "Sign in first.", code: "unauthorized" }) }));
    await p2.getByRole("button", { name: "Refresh" }).click();
    await p2.waitForURL(/\/login$/, { timeout: 15_000 });
    await p2.waitForTimeout(2500);
    ok(logins === 1, `401 redirects to /login once (navigations: ${logins})`);
    await c2.close();
    await c.close();
  }
}
await browser.close();
