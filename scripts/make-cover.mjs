// Renders the submission cover image (1920x1080 PNG) in the app's design tokens.
// Usage: npx next start -p 3002, then node scripts/make-cover.mjs [baseUrl] [--out=docs/cover.png]
import { chromium } from "playwright-core";

const args = process.argv.slice(2);
const base = args.find((a) => a.startsWith("http")) ?? "http://localhost:3002";
const out = args.find((a) => a.startsWith("--out="))?.split("=")[1] ?? "docs/cover.png";

const logo = (t) => `<img src="https://logos.composio.dev/api/${t}" alt="" style="width:40px;height:40px;border:2px solid var(--ink);background:#fff;padding:5px;flex:none">`;
const card = (t, title, sub, btn, fill) => `
  <div style="display:flex;align-items:center;gap:16px;border:2.5px solid var(--ink);background:var(--paper);box-shadow:6px 6px 0 var(--ink);padding:18px 20px">
    ${logo(t)}
    <div style="flex:1;min-width:0"><div style="font-weight:700;font-size:21px">${title}</div><div style="font-size:16px;margin-top:3px">${sub}</div></div>
    <div style="border:2.5px solid var(--ink);background:${fill};box-shadow:3px 3px 0 var(--ink);padding:9px 16px;font-weight:700;font-size:17px;color:#0b0b0b;white-space:nowrap">${btn}</div>
  </div>`;

const html = `
<div style="position:fixed;inset:0;z-index:2147483600;background:var(--paper);color:var(--ink);font-family:var(--font-sans);display:grid;grid-template-columns:1.1fr 1fr;gap:56px;align-items:center;padding:0 88px;overflow:hidden">
  <div>
    <div style="font-family:var(--font-mono);font-size:17px;letter-spacing:.14em;text-transform:uppercase">AWS Amplify Your Ideas · #workplace-efficiency</div>
    <div style="font-family:var(--font-display);font-size:150px;line-height:.95;font-weight:800;letter-spacing:-.045em;margin-top:22px">Actionbox</div>
    <div style="font-family:var(--font-display);font-size:46px;line-height:1.1;font-weight:800;letter-spacing:-.025em;margin-top:22px">Burn the backlog,<br>not the <span style="text-decoration:line-through;text-decoration-thickness:6px;text-decoration-color:#d23b2a">chat</span>.</div>
    <div style="font-size:23px;line-height:1.45;margin-top:22px;max-width:640px">Every to-do from Gmail, GitHub and Calendar, as a live card you finish in one tap.</div>
    <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:34px">
      ${["AWS Amplify Gen 3", "Amazon Bedrock", "Amazon Transcribe"].map((s) => `<span style="font-family:var(--font-mono);font-size:17px;border:2.5px solid var(--ink);background:var(--lime);padding:8px 14px;color:#0b0b0b">${s}</span>`).join("")}
    </div>
  </div>
  <div style="display:flex;flex-direction:column;gap:22px;transform:rotate(-2deg)">
    ${card("github", "Review: refactor auth middleware", "acme/api #412 · blocks release 1.4", "Approve", "var(--lime)")}
    ${card("gmail", "Alex needs sign-off on clause 4.2", "Gmail · 3 AI drafts ready", "Send reply", "var(--violet)")}
    ${card("googlecalendar", "Conflict at 3:00 PM", "Design review × 1:1 Sam", "Move 1:1", "var(--paper)")}
    <div style="font-family:var(--font-mono);font-size:15px;margin-top:6px">Generated with OpenUI · executed through Composio</div>
  </div>
</div>`;

const b = await chromium.launch({ channel: "msedge", headless: true });
const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.2 });
await p.goto(`${base}/offline`, { waitUntil: "networkidle" });
await p.evaluate((h) => document.body.insertAdjacentHTML("beforeend", h), html);
await p.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 15_000 });
await p.waitForTimeout(300);
await p.screenshot({ path: out });
await b.close();
console.log(`cover -> ${out} (1920x1080)`);
