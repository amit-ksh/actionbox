// E2E composer flow in demo mode: @mention picker (keyboard), proposal card (OpenUI), edit, inline confirm,
// simulated send + toast, Activity entry, the none card, and the microphone states (fake device, blocked, unsupported).
// Usage: node scripts/e2e-compose.mjs [baseUrl] [--mobile]   (also run at the end of scripts/e2e-demo.mjs)
import { chromium } from "playwright-core";

const base = process.argv[2]?.startsWith("http") ? process.argv[2] : "http://localhost:3002";
const mobile = process.argv.includes("--mobile");
const ctxOpts = mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 1000 } };
const ok = (c, m) => { console.log(c ? "PASS" : "FAIL", `compose: ${m}`); if (!c) process.exitCode = 1; };
const errors = [];

async function demoPage(browser, opts = {}, init, cookies = []) {
  const ctx = await browser.newContext({ ...ctxOpts, ...opts });
  if (cookies.length) await ctx.addCookies(cookies);
  const page = await ctx.newPage();
  if (init) await page.addInitScript(init);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/demo`, { waitUntil: "networkidle", timeout: 120_000 });
  await page.locator(".ab-feedrow").first().waitFor({ timeout: 60_000 });
  return { ctx, page };
}

// Client-side navigation (a full reload hydrates the inbox from the persisted cache, a known separate issue).
async function go(page, name, path) {
  if (mobile) await page.locator(".ab-mhead .ab-menubtn").click();
  await page.locator('nav[aria-label="App"]').getByRole("link", { name }).click();
  await page.waitForURL((u) => u.pathname === path, { timeout: 60_000 });
}

// 1) Typing, mentions, proposal, edit, confirm, toast, Activity.
{
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const { ctx, page } = await demoPage(browser);
  const input = page.locator("#ab-do-input");
  await input.click();
  await input.pressSequentially("@g");
  const list = page.getByRole("listbox", { name: "Connected apps" });
  await list.waitFor({ timeout: 5000 });
  const names = await list.getByRole("option").allTextContents();
  ok(names.length >= 3 && names.some((n) => n.includes("Gmail")), `@g opens the picker of connected apps (${names.length})`);
  ok((await input.getAttribute("aria-expanded")) === "true", "combobox aria-expanded=true while open");
  await input.press("ArrowDown");
  await input.press("ArrowUp");
  ok((await list.getByRole("option").first().getAttribute("aria-selected")) === "true", "arrow keys move the active option");
  await input.press("Escape");
  ok(await list.waitFor({ state: "hidden", timeout: 3000 }).then(() => true, () => false), "Escape closes the picker");
  ok(await input.evaluate((el) => el === document.activeElement), "Escape keeps focus in the bar");
  await input.pressSequentially("m");
  await list.waitFor();
  await input.press("Enter");
  ok((await input.inputValue()) === "@gmail ", `Enter inserts the mention ("${await input.inputValue()}")`);
  await input.pressSequentially("email Priya the Q1 deck link");
  await input.press("Enter");

  const card = page.getByTestId("compose-card");
  await card.waitFor({ timeout: 30_000 });
  const to = card.getByLabel("To", { exact: true });
  ok((await to.inputValue()) === "priya@example.com", `proposal card renders with To filled (${await to.inputValue()})`);
  const subject = card.getByLabel("Subject");
  ok((await subject.inputValue()).length > 0, `subject proposed ("${await subject.inputValue()}")`);
  await subject.fill("Q1 deck, final version");
  await to.fill("not-an-email");
  ok(await card.getByText(/Not an email address/).isVisible(), "invalid address is flagged inline");
  await to.fill("priya@example.com, sam@example.com");
  await page.screenshot({ path: `.shots/compose${mobile ? "-mobile" : ""}.png` });
  await card.getByRole("button", { name: "Send email" }).click();
  const confirm = card.getByRole("group", { name: "Confirm" });
  ok((await confirm.textContent())?.includes("Send to 2 people?"), `inline confirm counts recipients ("${(await confirm.textContent())?.slice(0, 40)}")`);
  await card.getByRole("button", { name: "Yes, send email" }).click();
  const toast = page.getByRole("status").filter({ hasText: "Email sent (simulated)" });
  await toast.waitFor({ timeout: 10_000 });
  ok(await toast.getByRole("button", { name: "Open in Gmail" }).isVisible(), "success toast with Open in Gmail");
  ok(!(await card.isVisible()), "card closes after the send");

  // Activity shows it (client-side navigation keeps the toast state irrelevant).
  await go(page, /Activity/, "/activity");
  await page.locator(".ab-log-row").first().waitFor({ timeout: 30_000 });
  ok(await page.locator(".ab-log-row").filter({ hasText: "Sent email" }).filter({ hasText: "Q1 deck, final version" }).count() === 1, "Activity lists the sent email with its subject");

  // Calendar proposal with guests and the bracketed confirm.
  await go(page, /Inbox/, "/inbox");
  await input.fill("@googlecalendar sync with sam@acme.com about the launch plan tomorrow");
  await input.press("Enter");
  await card.waitFor({ timeout: 30_000 });
  ok((await card.getByLabel("Guests").inputValue()) === "sam@acme.com", "event card fills guests the user wrote");
  ok(/^\d{4}-\d{2}-\d{2}T10:00$/.test(await card.getByLabel("Starts").inputValue()), "event card has a start time");
  await card.getByRole("button", { name: "Create event" }).click();
  ok((await card.getByRole("group", { name: "Confirm" }).textContent())?.includes("Create this event and invite 1 person?"), "event confirm names the guests");
  await card.getByRole("button", { name: "Yes, create event" }).click();
  await page.getByRole("status").filter({ hasText: "Event created (simulated)" }).waitFor({ timeout: 10_000 });
  ok(true, "event created (simulated)");

  // GitHub: repo suggestions, labels, create.
  await input.fill("@github issue in acme/api: login button broken on Safari, it's a bug");
  await input.press("Enter");
  await card.waitFor({ timeout: 30_000 });
  ok((await card.getByLabel("Repository").inputValue()) === "acme/api", "GitHub card keeps the repo the user named");
  ok((await card.getByLabel("Labels").inputValue()) === "bug", "GitHub card proposes the bug label");
  await card.getByRole("button", { name: "Create issue" }).click();
  await card.getByRole("button", { name: "Yes, create issue" }).click();
  await page.getByRole("status").filter({ hasText: "Issue opened (simulated)" }).waitFor({ timeout: 10_000 });
  ok(true, "GitHub issue opened (simulated)");
  await ctx.close();
  await browser.close();
}

// 1b) Jira and ClickUp (connected in this demo browser): ids come from lists, never guessed.
{
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const apps = { name: "ab_demo_apps", value: encodeURIComponent(JSON.stringify(["jira", "clickup"])), domain: new URL(base).hostname, path: "/" };
  const { ctx, page } = await demoPage(browser, {}, undefined, [apps]);
  const input = page.locator("#ab-do-input");
  const card = page.getByTestId("compose-card");
  await input.fill("@jira bug: export times out for large files");
  await input.press("Enter");
  await card.waitFor({ timeout: 30_000 });
  const project = card.getByLabel("Project");
  ok((await project.inputValue()) === "", "Jira project is not guessed: the user picks it");
  ok((await project.locator("option").allTextContents()).includes("Website (WEB)"), "Jira projects come from the read-only list");
  await card.getByRole("button", { name: "Create issue" }).click();
  await card.getByRole("button", { name: "Yes, create issue" }).click();
  await page.getByRole("alert").filter({ hasText: "Pick a Jira project" }).waitFor({ timeout: 5000 });
  ok(true, "creating without a project is stopped in the browser");
  await project.selectOption("WEB");
  ok((await card.getByLabel("Issue type").inputValue()) === "Bug", "issue type follows the request (Bug)");
  await card.getByRole("button", { name: "Create issue" }).click({ timeout: 5000 });
  await card.getByRole("button", { name: "Yes, create issue" }).click();
  await page.getByRole("status").filter({ hasText: "Jira issue created (simulated)" }).waitFor({ timeout: 10_000 });
  ok(true, "Jira issue created (simulated)");

  await input.fill("@clickup task: draft the launch post");
  await input.press("Enter");
  await card.waitFor({ timeout: 30_000 });
  await card.getByLabel("List").selectOption("902");
  await card.getByLabel("Due date").fill("2026-12-19");
  await card.getByRole("button", { name: "Create task" }).click();
  await card.getByRole("button", { name: "Yes, create task" }).click();
  await page.getByRole("status").filter({ hasText: "ClickUp task created (simulated)" }).waitFor({ timeout: 10_000 });
  ok(true, "ClickUp task created (simulated)");
  await ctx.close();
  await browser.close();
}

{
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const { ctx, page } = await demoPage(browser);
  const input = page.locator("#ab-do-input");
  // Unsupported app: a none card, nothing to confirm.
  await input.fill("@slack post hello in #general");
  await input.press("Enter");
  const none = page.getByTestId("compose-none");
  await none.waitFor({ timeout: 30_000 });
  ok((await none.textContent())?.includes("can't start actions in Slack"), "unsupported app gets a none card");
  await none.getByRole("button", { name: "Edit the request" }).click();
  ok(await input.evaluate((el) => el === document.activeElement), "Edit the request returns focus to the bar");

  // Microphone in a headless browser with no device: a calm message, not a crash.
  await page.getByRole("button", { name: "Dictate a request" }).click();
  const msg = page.locator(".ab-do-msg");
  await msg.waitFor({ timeout: 10_000 });
  ok(/microphone|record/i.test((await msg.textContent()) ?? ""), `mic without a device shows a message ("${(await msg.textContent())?.slice(0, 60)}")`);
  await ctx.close();

  // Unsupported browser: no mediaDevices.
  const { ctx: c2, page: p2 } = await demoPage(browser, {}, () => { Object.defineProperty(navigator, "mediaDevices", { value: undefined }); });
  await p2.getByRole("button", { name: "Dictate a request" }).click();
  await p2.locator(".ab-do-msg").filter({ hasText: "can't record audio" }).waitFor({ timeout: 10_000 });
  ok(true, "unsupported browser explains and offers typing");
  await c2.close();

  // Permission denied.
  const { ctx: c3, page: p3 } = await demoPage(browser, {}, () => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
  });
  await p3.getByRole("button", { name: "Dictate a request" }).click();
  const denied = p3.getByRole("alert").filter({ hasText: "Microphone access is blocked" });
  await denied.waitFor({ timeout: 10_000 });
  ok(true, "blocked microphone shows an alert");
  await c3.close();
  await browser.close();
}

// 2) Recording with Chromium's fake microphone: level meter, timer, stop, transcript fills the bar (never sent).
{
  const browser = await chromium.launch({ channel: "msedge", headless: true, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  const { ctx, page } = await demoPage(browser, { permissions: ["microphone"] });
  let posted = 0;
  page.on("request", (r) => { if (r.url().includes("/api/transcribe")) posted = r.postDataBuffer()?.length ?? -1; });
  let composed = 0;
  page.on("request", (r) => { if (r.url().endsWith("/api/compose")) composed++; });
  await page.getByRole("button", { name: "Dictate a request" }).click();
  await page.getByRole("timer").waitFor({ timeout: 10_000 });
  let lit = 0;
  // The fake device beeps about once a second: watch the meter for up to 4 s.
  for (let i = 0; i < 80 && lit === 0; i++) { lit = Math.max(lit, await page.locator(".ab-rec-meter i.on").count()); await page.waitForTimeout(50); }
  ok(lit > 0, `level meter moves with the fake microphone (${lit} bars)`);
  // The meter can light within the first second: give the 1 s timer up to 3 s to tick.
  await page.waitForFunction(() => /^0:0[1-9] \/ 1:00$/.test(document.querySelector('[role="timer"]')?.textContent ?? ""), null, { timeout: 3_000 }).catch(() => undefined);
  ok(/^0:0[1-9] \/ 1:00$/.test((await page.getByRole("timer").textContent()) ?? ""), `recording timer runs (${await page.getByRole("timer").textContent()})`);
  await page.getByRole("button", { name: "Stop and transcribe" }).click();
  const input = page.locator("#ab-do-input");
  await page.waitForFunction(() => (document.querySelector("#ab-do-input")?.value ?? "").startsWith("@gmail"), null, { timeout: 15_000 });
  ok(posted > 16000 && posted % 2 === 0, `uploaded 16 kHz PCM16 (${posted} bytes)`);
  ok((await input.inputValue()).startsWith("@gmail email Priya"), "transcript fills the bar for review");
  ok(composed === 0, "the transcript is not sent by itself");
  await ctx.close();
  await browser.close();
}

ok(errors.length === 0, `no page errors ${errors.join(" | ")}`);
