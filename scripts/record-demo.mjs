// Drives the demo videos in Edge at a human pace: the Burn The Chat cut (~60 s) and, with --cut=aws, the AWS
// Amplify hackathon cut (~2.5 min, adds the composer, slides and phone shots). Demo mode only: no API calls.
//
// Usage:
//   npm run build && npx next start -p 3002        (or pass the preview URL)
//   node scripts/record-demo.mjs [baseUrl] [--dark] [--step] [--countdown=5]
//     --step       wait for Enter in this terminal before each scene (record scene by scene)
//     --dark       record in dark theme
//     --countdown  seconds before the first scene (start Openscreen recording in this time)
//     --video=out.mp4  record without a screen recorder: headless frames + voiceover -> MP4 (ffmpeg)
// Scene lengths follow video/vo/timings.json when it exists (written by scripts/make-voiceover.mjs),
// otherwise the estimates below. Park the real mouse outside the window: a drawn cursor shows the clicks.
import { chromium } from "playwright-core";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { SLIDE_CSS, archSlide, securitySlide, toolkitSlide, mobileSlide, outroSlide } from "./demo-slides.mjs";

const args = process.argv.slice(2);
const base = args.find((a) => a.startsWith("http")) ?? "http://localhost:3002";
const step = args.includes("--step");
const dark = args.includes("--dark");
const shots = args.includes("--shots"); // save a screenshot at the end of each scene to .shots/
// --video=<out.mp4>: no screen recorder needed. Headless capture of the page's own frames (CDP screencast, sharp
// JPEG frames with timestamps), assembled by ffmpeg at 30 fps and muxed with video/vo/voiceover-full.mp3.
const videoOut = args.find((a) => a.startsWith("--video="))?.split("=")[1];
const countdown = videoOut ? 0 : Number(args.find((a) => a.startsWith("--countdown="))?.split("=")[1] ?? 5);
const W = 1440, H = 900;

// --cut=aws: the AWS hackathon cut (video/aws/voiceover.json, audio in video/vo-aws/). Default: Burn The Chat.
const cut = args.find((a) => a.startsWith("--cut="))?.split("=")[1];
const cfg = JSON.parse(readFileSync(cut ? `video/${cut}/voiceover.json` : "video/voiceover.json", "utf8"));
const VO = cut ? `video/vo-${cut}` : "video/vo";
const ORDER = cfg.scenes.map((s) => s.id);
// Seconds per scene: from the generated voiceover when present, else ~150 words a minute.
const EST = Object.fromEntries(cfg.scenes.map((s) => [s.id, Math.max(5, s.text.split(/\s+/).length / 2.4 + 0.6)]));
const timingsFile = `${VO}/timings.json`;
const LEN = existsSync(timingsFile) ? { ...EST, ...JSON.parse(readFileSync(timingsFile, "utf8")) } : EST;
const LIVE_URL = "https://actionbox.tech"; // production custom domain (aws amplifygen3 domain add, docs/proof/bedrock-production.log)
const REPO_URL = "https://github.com/amit-ksh/actionbox";

const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "ab-rec-")), {
  channel: "msedge",
  headless: Boolean(videoOut),
  viewport: videoOut ? { width: W, height: H } : null,
  deviceScaleFactor: videoOut ? 1 : undefined,
  colorScheme: dark ? "dark" : "light",
  args: videoOut
    ? ["--hide-scrollbars", "--force-device-scale-factor=1"]
    : [`--app=${base}/`, `--window-size=${W},${H + 32}`, "--window-position=0,0", "--force-device-scale-factor=1", "--hide-scrollbars"],
});
const page = ctx.pages()[0] ?? (await ctx.newPage());

// A drawn cursor with a click ripple (Playwright clicks don't move the OS pointer).
await ctx.addInitScript(() => {
  const css = `#ab-cur{position:fixed;left:0;top:0;width:22px;height:22px;z-index:2147483647;pointer-events:none;
    transform:translate(-100px,-100px);transition:transform .55s cubic-bezier(.3,.7,.2,1)}
    #ab-cur svg{filter:drop-shadow(2px 2px 0 rgba(0,0,0,.35))}
    .ab-ripple{position:fixed;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:3px solid #7c5cff;
    z-index:2147483646;pointer-events:none;animation:ab-rip .45s ease-out forwards}
    @keyframes ab-rip{from{transform:scale(.3);opacity:1}to{transform:scale(1.6);opacity:0}}`;
  const add = () => {
    if (document.getElementById("ab-cur")) return;
    const s = document.createElement("style"); s.textContent = css; document.head.append(s);
    const c = document.createElement("div"); c.id = "ab-cur";
    c.innerHTML = '<svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 2l15 8-6.5 1.6L8.5 18z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.append(c);
    const last = sessionStorage.getItem("ab-cur");
    if (last) c.style.transform = last;
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
});

const wait = (s) => page.waitForTimeout(Math.round(s * 1000));
async function pointTo(locator) {
  await locator.scrollIntoViewIfNeeded();
  const b = await locator.boundingBox();
  if (!b) return;
  const x = b.x + Math.min(b.width / 2, 60), y = b.y + b.height / 2;
  await page.evaluate(([x, y]) => {
    const c = document.getElementById("ab-cur");
    if (!c) return;
    const t = `translate(${x - 3}px, ${y - 2}px)`;
    c.style.transform = t;
    sessionStorage.setItem("ab-cur", t);
  }, [x, y]);
  await wait(0.6);
  return { x, y };
}
async function tap(locator) {
  const p = await pointTo(locator);
  if (p) await page.evaluate(([x, y]) => {
    const r = document.createElement("div"); r.className = "ab-ripple"; r.style.left = `${x}px`; r.style.top = `${y}px`;
    document.body.append(r); setTimeout(() => r.remove(), 500);
  }, [p.x, p.y]);
  await locator.click();
}
/** Runs a scene and pads it to its voiceover length. */
const sceneStart = {}; // seconds from the take start, per scene
async function scene(name, fn) {
  if (step) { const rl = createInterface({ input: process.stdin, output: process.stdout }); await rl.question(`\n[${name}] Enter to play… `); rl.close(); }
  const t0 = Date.now();
  sceneStart[name] = takeStart ? t0 / 1000 - takeStart : 0;
  console.log(`> ${name} (${LEN[name]} s)`);
  await fn();
  if (shots) await page.screenshot({ path: `.shots/rec-${name}.png` });
  const left = LEN[name] - (Date.now() - t0) / 1000;
  if (left > 0) await wait(left); else console.log(`  ${name} ran ${(-left).toFixed(1)} s over its voiceover`);
}

// Warm everything up before the countdown so the take has no cold loads.
await page.goto(`${base}/`, { waitUntil: "networkidle" });
if (dark) await page.evaluate(() => localStorage.setItem("ab-theme", "dark"));
await page.evaluate(() => localStorage.setItem("ab-install-dismissed", "1")); // no install prompt over the cards
await page.goto(`${base}/demo`, { waitUntil: "networkidle" });
await page.locator(".ab-feedrow").first().waitFor({ timeout: 60_000 });
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.evaluate(() => window.scrollTo(0, 0));
await wait(1);

// AWS cut: phone screenshots (390x844 @2x) for the mobile slide, taken before the take.
let mobileShots = [];
if (ORDER.includes("mobile")) {
  const mb = await chromium.launch({ channel: "msedge", headless: true });
  const mctx = await mb.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: dark ? "dark" : "light" });
  await mctx.addInitScript(() => localStorage.setItem("ab-install-dismissed", "1"));
  const mp = await mctx.newPage();
  const shot = async () => `data:image/jpeg;base64,${(await mp.screenshot({ type: "jpeg", quality: 90 })).toString("base64")}`;
  await mp.goto(`${base}/demo`, { waitUntil: "networkidle" });
  await mp.locator(".ab-feedrow").first().waitFor({ timeout: 60_000 });
  await mp.waitForTimeout(800);
  mobileShots.push(await shot());
  await mp.locator(".ab-feedrow").first().click();
  await mp.locator(".ab-detail").getByRole("button", { name: /^Approve/ }).waitFor({ timeout: 30_000 });
  await mp.waitForTimeout(900);
  mobileShots.push(await shot());
  await mp.goto(`${base}/activity`, { waitUntil: "networkidle" });
  await mp.locator("button.ab-heat-cell").first().waitFor({ timeout: 30_000 });
  await mp.waitForTimeout(600);
  mobileShots.push(await shot());
  await mb.close();
}

/** Shows a full-screen slide over the current page (tokens and fonts come from the app's CSS). */
async function showSlide(html, cls = "") {
  await page.evaluate(([css, html, cls]) => {
    if (!document.getElementById("sl-css")) { const s = document.createElement("style"); s.id = "sl-css"; s.textContent = css; document.head.append(s); }
    document.querySelectorAll(".sl").forEach((el) => el.remove());
    document.getElementById("ab-cur")?.style.setProperty("display", "none");
    const d = document.createElement("div"); d.className = `sl ${cls}`; d.innerHTML = html;
    document.body.append(d);
    requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add("on")));
  }, [SLIDE_CSS, html, cls]);
}

// Frame capture starts exactly at the first scene, so the voiceover track lines up from 0:00.
const frames = [];
let cdp, framesDir, takeStart = 0;
if (videoOut) {
  framesDir = mkdtempSync(join(tmpdir(), "ab-frames-"));
  cdp = await ctx.newCDPSession(page);
  cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
    const file = join(framesDir, `f${String(frames.length).padStart(5, "0")}.jpg`);
    frames.push({ file, t: metadata.timestamp });
    writeFileSync(file, Buffer.from(data, "base64"));
    await cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined);
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 95, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  takeStart = Date.now() / 1000;
  console.log("Capturing frames…");
}

if (!step) {
  for (let i = countdown; i > 0; i--) { process.stdout.write(`\rStart recording… ${i} `); await wait(1); }
  console.log("\rRecording take started.        ");
}

const SCENES = {
  hook: async () => {
    await wait(1.5); // hero
    if (shots) await page.screenshot({ path: ".shots/rec-hero.png" });
    const burn = page.locator("[data-burn-toggle]").first();
    if (await burn.count()) {
      // Smooth scroll to the chat-vs-interface section, then burn the chat.
      await burn.evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
      await wait(1.4);
      await tap(burn);
      await wait(1.8);
    }
  },

  inbox: async () => {
    const open = page.locator('a[href="/demo"]:visible').first();
    await tap(open);
    await page.waitForURL(/\/inbox/, { timeout: 60_000 });
    await page.locator(".ab-feedrow").first().waitFor();
    await wait(1.2);
    // Glide over the three sources so the viewer sees the mix.
    for (const t of ["Contract terms", "Conflict at 3:00 PM"]) await pointTo(page.locator(".ab-feedrow", { hasText: t }));
  },

  pr: async () => {
    await tap(page.locator(".ab-feedrow", { hasText: "refactor auth middleware" }));
    const approve = page.locator(".ab-detail").getByRole("button", { name: /^Approve/ });
    await approve.waitFor({ timeout: 30_000 });
    await wait(1.8);
    await tap(approve);
    await wait(0.5);
    await tap(page.getByRole("button", { name: /^Yes,/ }));
    await page.getByText(/PR approved/).waitFor({ timeout: 10_000 });
  },

  reply: async () => {
    await tap(page.locator(".ab-feedrow", { hasText: "Re: Contract terms" }));
    await page.locator(".ab-detail textarea").waitFor({ timeout: 30_000 });
    await wait(1.2);
    await tap(page.locator(".ab-detail").getByRole("button", { name: "friendly" }));
    await wait(1.4);
    await tap(page.locator(".ab-detail").getByRole("button", { name: /^Send/ }));
    await wait(0.4);
    await tap(page.getByRole("button", { name: /^Yes,/ }));
    await page.getByText(/Reply sent/).waitFor({ timeout: 10_000 });
  },

  conflict: async () => {
    await tap(page.locator(".ab-feedrow", { hasText: "Conflict at 3:00 PM" }));
    const slots = page.locator(".ab-detail .ab-slot");
    await slots.first().waitFor({ timeout: 30_000 });
    await wait(1.5);
    if ((await slots.count()) > 1) await tap(slots.nth(1));
    await wait(0.8);
    await tap(page.locator(".ab-detail").getByRole("button", { name: /^Move/ }));
    await wait(0.4);
    await tap(page.getByRole("button", { name: /^Yes,/ }));
    await page.getByText(/Event moved/).waitFor({ timeout: 10_000 });
  },

  ask: async () => {
    const ask = page.locator(".ab-ask input");
    await tap(ask);
    await page.keyboard.type("What's urgent today?", { delay: 55 });
    await wait(0.3);
    await page.keyboard.press("Enter");
    await page.locator(".ab-detail").getByText("Start here").waitFor({ timeout: 30_000 });
  },

  outro: async () => {
    await tap(page.locator('nav[aria-label="App"]').getByRole("link", { name: /Activity/ }));
    await page.locator("button.ab-heat-cell").first().waitFor({ timeout: 30_000 });
    await wait(1.6);
    // End card in the brand tokens.
    await page.evaluate(() => {
      const d = document.createElement("div");
      d.style.cssText = "position:fixed;inset:0;z-index:2147483640;display:grid;place-items:center;background:var(--paper);opacity:0;transition:opacity .5s";
      d.innerHTML = `<div style="text-align:center;font-family:var(--font-display, var(--font-sans));color:var(--ink)">
        <div style="font-size:84px;line-height:1.05;font-weight:800;letter-spacing:-.03em">Actionbox</div>
        <div style="font-size:28px;line-height:1.3;margin-top:14px">Burn the backlog, not the chat.</div>
        <div style="margin-top:28px;display:inline-block;padding:10px 18px;border:2px solid var(--ink);box-shadow:4px 4px 0 var(--ink);background:var(--lime);font-family:var(--font-mono, monospace);font-size:16px">
          Built with OpenUI · Composio · AWS Amplify</div></div>`;
      document.body.append(d);
      document.getElementById("ab-cur")?.remove();
      requestAnimationFrame(() => (d.style.opacity = "1"));
    });
  },

  compose: async () => {
    const input = page.locator("#ab-do-input");
    await tap(input);
    await input.pressSequentially("@gm", { delay: 70 });
    await page.getByRole("listbox", { name: "Connected apps" }).waitFor({ timeout: 5000 });
    await wait(0.3);
    await input.press("Enter");
    await input.pressSequentially("email Priya the Q1 deck link", { delay: 45 });
    await input.press("Enter");
    const card = page.getByTestId("compose-card");
    await card.waitFor({ timeout: 30_000 });
    await wait(1.6);
    await tap(card.getByRole("button", { name: "Send email" }));
    await wait(0.6);
    await tap(card.getByRole("button", { name: /^Yes, send/ }));
    await page.getByRole("status").filter({ hasText: "Email sent" }).waitFor({ timeout: 10_000 });
  },
  arch: () => showSlide(archSlide()),
  security: () => showSlide(securitySlide(), "center"),
  toolkit: () => showSlide(toolkitSlide(), "center"),
  mobile: () => showSlide(mobileSlide(mobileShots)),
};
if (cut === "aws") SCENES.outro = () => showSlide(outroSlide({ live: LIVE_URL, repo: REPO_URL }));

for (const id of ORDER) {
  if (!SCENES[id]) throw new Error(`no scene named ${id}`);
  await scene(id, SCENES[id]);
}

await wait(1.5);
if (shots) await page.screenshot({ path: ".shots/rec-endcard.png" });
if (!videoOut) console.log("Take finished. Stop the recording.");
const takeEnd = Date.now() / 1000;
if (videoOut) await cdp.send("Page.stopScreencast").catch(() => undefined);
await ctx.close();

if (videoOut) {
  // Variable-rate frame list (each frame shown until the next), then 30 fps H.264 + the voiceover.
  if (!frames.length) throw new Error("no frames captured");
  const lines = ["ffconcat version 1.0"];
  frames.forEach((f, i) => {
    const start = i === 0 ? takeStart : f.t;
    const next = frames[i + 1]?.t ?? takeEnd;
    lines.push(`file '${f.file.replace(/\\/g, "/")}'`, `duration ${Math.max(0.001, next - start).toFixed(4)}`);
  });
  lines.push(`file '${frames.at(-1).file.replace(/\\/g, "/")}'`);
  const list = join(framesDir, "frames.txt");
  writeFileSync(list, lines.join("\n"));
  mkdirSync(dirname(videoOut), { recursive: true });
  // Each scene's voiceover clip starts when that scene actually started on screen (no drift if one runs long).
  const clips = ORDER.map((name, i) => ({ name, file: `${VO}/${String(i + 1).padStart(2, "0")}-${name}.mp3` })).filter((c) => c.name in sceneStart).filter((c) => existsSync(c.file));
  const ff = ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list];
  for (const c of clips) ff.push("-i", c.file);
  ff.push("-c:v", "libx264", "-preset", "slow", "-crf", "16", "-movflags", "+faststart");
  if (clips.length) {
    const delays = clips.map((c, i) => `[${i + 1}:a]adelay=${Math.round(sceneStart[c.name] * 1000 + 150)}:all=1[a${i}]`).join(";");
    const mix = `${clips.map((_, i) => `[a${i}]`).join("")}amix=inputs=${clips.length}:normalize=0:duration=longest[aout]`;
    ff.push("-filter_complex", `[0:v]fps=30,scale=${W}:${H}:flags=lanczos,format=yuv420p[vout];${delays};${mix}`, "-map", "[vout]", "-map", "[aout]", "-c:a", "aac", "-b:a", "192k");
  } else {
    ff.push("-vf", `fps=30,scale=${W}:${H}:flags=lanczos,format=yuv420p`);
  }
  ff.push("-t", (takeEnd - takeStart).toFixed(2), videoOut);
  execFileSync("ffmpeg", ff, { stdio: "inherit" });
  rmSync(framesDir, { recursive: true, force: true });
  console.log(`${frames.length} frames, ${(takeEnd - takeStart).toFixed(1)} s -> ${videoOut}${clips.length ? ` (voiceover: ${clips.length} lines)` : ""}`);
}
