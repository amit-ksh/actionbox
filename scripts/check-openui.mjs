// T-05 acceptance: a model-generated card renders and its Approve button reaches onAction as {type:"ApprovePR", params}.
// Usage: node scripts/check-openui.mjs [baseUrl]   (uses the installed Microsoft Edge)
import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://localhost:3002";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 1400 } });
page.on("console", (m) => m.type() === "error" && console.log("console error:", m.text().slice(0, 300)));
await page.goto(`${base}/dev/openui`, { waitUntil: "networkidle", timeout: 120_000 });
await page.getByRole("button", { name: /^Approve/ }).first().waitFor({ timeout: 60_000 });
console.log("source:", await page.locator("#card-source").innerText());
await page.screenshot({ path: ".shots/openui-card.png", fullPage: true });
await page.getByRole("button", { name: /^Approve/ }).first().click();
await page.getByRole("button", { name: /^Yes,/ }).click();
const log = JSON.parse(await page.locator("#action-log").innerText());
console.log("onAction:", JSON.stringify(log[0]));
await browser.close();
if (log[0]?.type !== "ApprovePR" || log[0]?.params?.number !== 412) process.exit(1);
console.log("OK");
