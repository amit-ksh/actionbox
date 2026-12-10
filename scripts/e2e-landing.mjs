// Landing check in light and dark: WCAG contrast of every visible text node (4.5:1, large text 3:1),
// UI borders of controls (3:1), and every image source (<img>, CSS background-image, <svg><use>, favicon)
// must load with no failed request or CSP refusal. Also checks the app mark in the /demo sidebar.
// Usage: node scripts/e2e-landing.mjs [baseUrl] [--mobile] [--verbose]
import { chromium } from "playwright-core";

const base = process.argv[2]?.startsWith("http") ? process.argv[2] : "http://localhost:3002";
const mobile = process.argv.includes("--mobile");
const verbose = process.argv.includes("--verbose");
const browser = await chromium.launch({ channel: "msedge", headless: true });
const ctxOpts = mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 1000 } };
const ok = (c, m) => { console.log(c ? "PASS" : "FAIL", m); if (!c) process.exitCode = 1; };

// Runs in the page: returns contrast failures for text and control borders.
function audit() {
  const cvs = document.createElement("canvas").getContext("2d");
  const parse = (c) => {
    const m = /rgba?\(([^)]+)\)/.exec(c);
    if (m) {
      const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
      return [p[0], p[1], p[2], p[3] ?? 1];
    }
    cvs.fillStyle = "#000"; cvs.fillStyle = c; // normalise other syntaxes (oklch, color-mix...)
    const f = cvs.fillStyle;
    if (f.startsWith("#")) return [parseInt(f.slice(1, 3), 16), parseInt(f.slice(3, 5), 16), parseInt(f.slice(5, 7), 16), 1];
    return parse(f);
  };
  const over = (top, bot) => { const a = top[3]; return [0, 1, 2].map((i) => top[i] * a + bot[i] * (1 - a)).concat(1); };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const bgOf = (el) => {
    const layers = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
    }
    let bg = [255, 255, 255, 1];
    for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
    return bg;
  };
  const opacityOf = (el) => { let o = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o; };
  const visible = (el) => {
    if (el.closest('[aria-hidden="true"]')) return false;
    const s = getComputedStyle(el);
    if (s.visibility === "hidden" || s.display === "none") return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && el.checkVisibility?.({ opacityProperty: false, visibilityProperty: true }) !== false;
  };
  const path = (el) => { const p = []; for (let n = el; n && n.nodeType === 1 && p.length < 4; n = n.parentElement) p.unshift(n.tagName.toLowerCase() + (n.className && typeof n.className === "string" ? "." + n.className.trim().split(/\s+/)[0] : "")); return p.join(">"); };
  const fails = [];
  let checked = 0;
  const seen = new Set();
  const walker = document.createTreeWalker(document.querySelector(".ab-landing") ?? document.body, NodeFilter.SHOW_TEXT);
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    const el = t.parentElement;
    if (!t.textContent.trim() || !el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    if (opacityOf(el) < 0.05) continue; // fully faded decorative states
    const s = getComputedStyle(el);
    const bg = bgOf(el);
    const fg = over([...parse(s.color).slice(0, 3), parse(s.color)[3] * opacityOf(el)], bg);
    const px = parseFloat(s.fontSize);
    const large = px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700);
    const need = large ? 3 : 4.5;
    const r = ratio(fg, bg);
    checked++;
    if (r < need) fails.push({ kind: "text", ratio: +r.toFixed(2), need, text: t.textContent.trim().slice(0, 40), color: s.color, bg: `rgb(${bg.slice(0, 3).map(Math.round).join(",")})`, at: path(el) });
  }
  // Control borders (buttons, links styled as buttons, inputs): 3:1 against the surrounding background.
  for (const el of document.querySelectorAll(".ab-landing a, .ab-landing button, .ab-landing input, header button")) {
    if (!visible(el)) continue;
    const s = getComputedStyle(el);
    if (parseFloat(s.borderTopWidth) < 1 || s.borderTopStyle === "none") continue;
    const bc = parse(s.borderTopColor);
    if (bc[3] === 0) continue;
    const outside = bgOf(el.parentElement);
    const inside = bgOf(el);
    const r = Math.max(ratio(over(bc, outside), outside), ratio(inside, outside)); // the border or the fill must separate the control
    checked++;
    if (r < 3) fails.push({ kind: "border", ratio: +r.toFixed(2), need: 3, text: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40), color: s.borderTopColor, bg: `rgb(${outside.slice(0, 3).map(Math.round).join(",")})`, at: path(el) });
  }
  return { checked, fails };
}

// Runs in the page: every image source on the page and whether it loaded.
async function images() {
  const out = [];
  // Lazy images in closed drawers never start loading on their own: load them all to test their sources.
  for (const img of document.querySelectorAll('img[loading="lazy"]')) img.loading = "eager";
  for (const img of document.querySelectorAll("img")) {
    if (!img.complete) await new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); setTimeout(r, 8000); });
    out.push({ kind: "img", src: img.currentSrc || img.src, ok: img.naturalWidth > 0 });
  }
  const urls = new Set();
  for (const el of document.querySelectorAll("*")) {
    for (const p of [getComputedStyle(el).backgroundImage, getComputedStyle(el, "::before").backgroundImage, getComputedStyle(el, "::after").backgroundImage]) {
      for (const m of p.matchAll(/url\("?([^")]+)"?\)/g)) urls.add(m[1]);
    }
  }
  for (const u of urls) {
    const ok = await new Promise((r) => { const i = new Image(); i.onload = () => r(i.naturalWidth > 0); i.onerror = () => r(false); i.src = u; setTimeout(() => r(false), 8000); });
    out.push({ kind: "css-bg", src: u, ok });
  }
  for (const use of document.querySelectorAll("svg use")) {
    const href = use.getAttribute("href") || use.getAttribute("xlink:href") || "";
    out.push({ kind: "svg-use", src: href, ok: href.startsWith("#") ? Boolean(document.getElementById(href.slice(1))) : true });
  }
  for (const l of document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')) {
    const res = await fetch(l.href).catch(() => null);
    out.push({ kind: "icon-link", src: l.getAttribute("href"), ok: Boolean(res?.ok && /image|svg|octet/.test(res.headers.get("content-type") ?? "")) });
  }
  return out;
}

const totals = {};
for (const theme of ["light", "dark"]) {
  const ctx = await browser.newContext(ctxOpts);
  await ctx.addInitScript((t) => { try { localStorage.setItem("ab-theme", t); } catch {} }, theme);
  const page = await ctx.newPage();
  const net = [];
  page.on("console", (m) => { if (/Refused to load|Content Security Policy/i.test(m.text())) net.push(`CSP: ${m.text().slice(0, 200)}`); });
  page.on("requestfailed", (r) => { if (["image", "stylesheet", "font"].includes(r.resourceType())) net.push(`failed ${r.resourceType()} ${r.url()} ${r.failure()?.errorText}`); });
  page.on("response", (r) => { if (r.status() >= 400 && ["image", "font", "stylesheet"].includes(r.request().resourceType())) net.push(`${r.status()} ${r.url()}`); });
  await page.goto(`${base}/`, { waitUntil: "networkidle", timeout: 120_000 });
  ok((await page.evaluate(() => document.documentElement.dataset.theme)) === theme, `${theme}: <html data-theme="${theme}"> from localStorage`);
  ok((await page.locator(".ab-landing[data-theme]").count()) === 0, `${theme}: landing wrapper is not forced to one theme`);
  // Scroll through so lazy images load, then let the entrance animations finish.
  const h = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < h; y += 700) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(120); }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(3000);
  const { checked, fails } = await page.evaluate(audit);
  totals[theme] = fails.length;
  ok(fails.length === 0, `${theme}: contrast ${checked} checks, ${fails.length} below threshold`);
  for (const f of verbose ? fails : fails.slice(0, 25)) console.log(`   ${f.kind} ${f.ratio}<${f.need} "${f.text}" ${f.color} on ${f.bg} @ ${f.at}`);
  if (!verbose && fails.length > 25) console.log(`   ... ${fails.length - 25} more (--verbose)`);
  // Burned state of the demo: the preview rows become real content at full opacity.
  await page.locator("[data-burn-toggle]").click();
  await page.waitForTimeout(700);
  ok(await page.evaluate(() => document.querySelector("[data-burn-root]")?.classList.contains("is-burned") === true), `${theme}: burn toggle switches the demo`);
  const burned = await page.evaluate(audit);
  totals[theme] += burned.fails.length;
  ok(burned.fails.length === 0, `${theme} (demo burned): contrast ${burned.checked} checks, ${burned.fails.length} below threshold`);
  for (const f of burned.fails) console.log(`   ${f.kind} ${f.ratio}<${f.need} "${f.text}" ${f.color} on ${f.bg} @ ${f.at}`);
  await page.locator("[data-burn-toggle]").click();
  const imgs = await page.evaluate(images);
  const broken = imgs.filter((i) => !i.ok);
  ok(broken.length === 0 && net.length === 0, `${theme}: ${imgs.length} image sources load (${broken.length} broken, ${net.length} failed requests/CSP)`);
  for (const b of broken) console.log(`   broken ${b.kind} ${b.src}`);
  for (const n of [...new Set(net)]) console.log(`   ${n}`);
  // Theme toggle in the landing top bar flips the theme and remembers it (phones: inside the hamburger menu).
  if (mobile) await page.locator("header .ab-menubtn").click();
  const toggle = page.locator("header").getByRole("button", { name: /Switch to (dark|light) mode/ });
  ok((await toggle.count()) === 1, `${theme}: theme toggle in the landing top bar`);
  if (await toggle.count()) {
    await toggle.click();
    const flipped = await page.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem("ab-theme")]);
    const want = theme === "light" ? "dark" : "light";
    ok(flipped[0] === want && flipped[1] === want, `${theme}: toggle switches to ${want} and saves it`);
  }
  await page.screenshot({ path: `.shots/landing-${theme}${mobile ? "-mobile" : ""}.png` });

  // App sidebar mark (demo inbox).
  if (theme === "light") {
    await page.goto(`${base}/demo`, { waitUntil: "networkidle", timeout: 120_000 });
    const marks = await page.evaluate(images);
    const bad = marks.filter((i) => !i.ok);
    ok(bad.length === 0, `app (/inbox demo): ${marks.length} image sources load (${bad.length} broken)`);
    for (const b of bad) console.log(`   broken ${b.kind} ${b.src}`);
  }
  await ctx.close();
}
console.log(`contrast failures: light=${totals.light} dark=${totals.dark}`);

// ---------- Header and mobile layout (owner, 2026-12-10). ----------
{
  // 1440px: no clock text in the header; nav centred in the header; nav anchors scroll to their sections.
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/`, { waitUntil: "networkidle", timeout: 120_000 });
  const head = await page.evaluate(() => {
    const h = document.querySelector(".ab-landing header").getBoundingClientRect();
    const n = document.querySelector(".ab-landing header nav.l-nav").getBoundingClientRect();
    return { text: document.querySelector(".ab-landing header").textContent, left: n.left - h.left, right: h.right - n.right };
  });
  ok(!/\d{1,2}:\d{2}\s*(AM|PM)|apps ·|actions/i.test(head.text), "header: no clock / counter text");
  ok(Math.abs(head.left - head.right) < 8, `header: nav centred at 1440px (left gap ${head.left.toFixed(1)}, right gap ${head.right.toFixed(1)})`);
  await page.locator('.ab-landing header nav.l-nav a[href="#pricing"]').click();
  await page.waitForTimeout(1200);
  const top = await page.evaluate(() => document.getElementById("pricing").getBoundingClientRect().top);
  ok(Math.abs(top) < 40, `header: "Pricing" scrolls to #pricing (top ${Math.round(top)})`);
  await ctx.close();
}
for (const theme of ["light", "dark"]) {
  for (const w of [360, 390, 414, 768]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, hasTouch: true, isMobile: true });
    await ctx.addInitScript((t) => { try { localStorage.setItem("ab-theme", t); } catch {} }, theme);
    const page = await ctx.newPage();
    await page.goto(`${base}/`, { waitUntil: "networkidle", timeout: 120_000 });
    await page.waitForTimeout(500);
    const o = await page.evaluate(() => ({ sw: document.scrollingElement.scrollWidth, vw: innerWidth }));
    ok(o.sw <= o.vw, `${theme} ${w}px /: no horizontal scroll (scrollWidth ${o.sw} <= ${o.vw})`);
    if (theme === "light" && w === 390) {
      const btn = page.locator("header .ab-menubtn");
      const panel = page.locator("#l-menu");
      ok(await btn.isVisible() && !(await page.locator(".ab-landing header nav.l-nav").isVisible()), "menu: hamburger replaces the nav below 860px");
      const b = await btn.boundingBox();
      ok(b.width >= 44 && b.height >= 44 && (await btn.getAttribute("aria-controls")) === "l-menu" && (await btn.getAttribute("aria-label")) === "Open menu", `menu: button ${b.width}x${b.height}, aria-controls, "Open menu"`);
      await btn.click();
      ok((await btn.getAttribute("aria-expanded")) === "true" && (await btn.getAttribute("aria-label")) === "Close menu" && (await panel.isVisible()), "menu: click opens the panel (aria-expanded=true)");
      ok(await page.evaluate(() => document.getElementById("l-menu").contains(document.activeElement)), "menu: focus moves into the panel");
      ok(await page.evaluate(() => getComputedStyle(document.body).overflow === "hidden"), "menu: body scroll locked");
      const targets = await panel.locator("a, button").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
      ok(targets.length >= 6 && targets.every((h) => h >= 44), `menu: ${targets.length} links/buttons, all >= 44px tall (${targets.join(",")})`);
      ok((await panel.getByRole("button", { name: /Switch to/ }).count()) === 1 && (await panel.getByRole("link", { name: /OPEN THE APP/ }).count()) === 1, "menu: theme toggle and OPEN THE APP inside");
      await page.keyboard.press("Escape");
      ok((await btn.getAttribute("aria-expanded")) === "false" && !(await panel.isVisible()), "menu: Escape closes");
      ok(await page.evaluate(() => document.activeElement?.classList.contains("ab-menubtn")), "menu: focus returns to the button");
      await btn.click();
      await page.mouse.click(200, 780); // the backdrop, below the panel
      ok((await btn.getAttribute("aria-expanded")) === "false", "menu: tap outside closes");
      await btn.click();
      await panel.getByRole("link", { name: /Pricing/ }).click();
      await page.waitForTimeout(2500);
      const t = await page.evaluate(() => document.getElementById("pricing").getBoundingClientRect().top);
      ok((await btn.getAttribute("aria-expanded")) === "false" && Math.abs(t) < 40, `menu: link tap closes and scrolls to #pricing (top ${Math.round(t)})`);
      await page.evaluate(() => window.scrollTo(0, 0));
      await btn.click();
      await page.screenshot({ path: ".shots/landing-menu-mobile.png" });
    }
    await ctx.close();
  }
}
await browser.close();
