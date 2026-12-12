// Ports design/canvas/project/Main.dc.html into src/app/(marketing)/landing-markup.ts (T-17).
// Renders the canvas template (sc-for / sc-if / {{...}}) with the design's own data, maps raw colours
// to design tokens, blob images to the Composio logo API, and prototype links to app routes.
// Usage: node scripts/port-landing.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync("design/canvas/project/Main.dc.html", "utf8");
const body = html.slice(html.indexOf("</helmet>") + 9, html.indexOf("</x-dc>"));
const script = html.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];

// Run the design's own renderVals() with a stub DCLogic.
const sandbox = { result: null };
vm.runInNewContext(`class DCLogic { constructor(p){ this.props = p; this.state = {}; } setState(){} }\n${script}\nresult = new Component({}).renderVals();`, sandbox);
const data = sandbox.result;

const BLOB = {
  "26c7ac95c9bf9a07469c793683cbb250": "/icons/mark.svg",
  aaf2a371fb827014b1496df207594b3b: "gmail", "33d6ab64ee5fb3d40d742246b6d01e33": "github", "6d188f76da06750a069deeef90ceefa5": "googlecalendar",
  "98bbbfec399c7c9516b715078aac91ef": "slack", "8023b048e2159465518398217eff41cd": "linear", "658c4bf6603bdffe48883f83708651b4": "notion",
  b6b2ee8826de843c40d0604da0cba117: "jira", "2f182b9540f6741ebc6d6b69f6d461bd": "googledrive", "32048c77395731190d1c716f0f08b421": "discord",
  "8dcba773bb64551e2c096a3f2f37d87b": "figma", c62a621d1ab027b7865a337c333c75a2: "trello", "8dfa3f461ad33aa8930700a57752e5d8": "asana",
  f3d87ab48d083ac7c56977c32faa8af4: "hubspot", bea193221eb6e8c2c5d5267d2b98017b: "zoom", "4c803b703e4aabb8bb1f9e9262ddf801": "outlook",
  "90ad187f5fbda67b6377d633ee864939": "googlemeet", "7544b807f6eb45823d1c6ee51ec81fbd": "googlesheets", c1a0d89dbdc1c8b064d76a2bc626c9d4: "stripe",
  "67ef0350ecd1ad95d285912dbf29cbba": "sentry", a083653b6d7b213bc64a3392b815e3bf: "gitlab", f35307749faacea9bfbcc7e6fcb6a37d: "clickup",
  "4d518391825561f915aed46315b1fccc": "airtable", ee32b83b7a1e3b1b11ab8056d5480f4d: "salesforce", "75908c4eee609f9f5eab69870187293c": "microsoft_teams",
};
const blob = (s) => s.replace(/\/_blob\/([0-9a-f]{32})/g, (_, id) => {
  const v = BLOB[id];
  if (!v) throw new Error(`unknown blob ${id}`);
  return v.startsWith("/") ? v : `https://logos.composio.dev/api/${v}`;
});

const get = (scope, path) => path.trim().split(".").reduce((o, k) => (o == null ? undefined : o[k]), scope);
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// Special handling for the interactive burn demo: both states are rendered, CSS shows one.
const SPECIAL = {
  burnLabel: '<span class="l-chat-only">Burn the chat</span><span class="l-burn-only">Bring back the chat</span>',
  burnBg: "var(--burn-bg)",
  toggleBurn: "",
};

function interp(s, scope) {
  return s.replace(/\{\{([^}]+)\}\}/g, (_, expr) => {
    const k = expr.trim();
    if (k in SPECIAL) return SPECIAL[k];
    if (k === "r.opacity") return "var(--burn-op)";
    const v = get(scope, k);
    if (v === undefined) throw new Error(`missing ${k}`);
    return k.endsWith(".style") || k === "b" || k.endsWith("bg") || k.endsWith(".shadow") || k.endsWith(".c") || k.endsWith(".bar") || k.endsWith(".op") || k.endsWith(".pad") || k.endsWith(".cls") || k.endsWith(".src") || k.endsWith(".logo") ? String(v) : esc(v);
  });
}

// Minimal recursive renderer for <sc-for> and <sc-if>.
function render(src, scope) {
  let out = "";
  let i = 0;
  while (i < src.length) {
    const next = src.slice(i).search(/<sc-(for|if)\b/);
    if (next < 0) { out += interp(src.slice(i), scope); break; }
    out += interp(src.slice(i, i + next), scope);
    i += next;
    const tag = src.startsWith("<sc-for", i) ? "sc-for" : "sc-if";
    const openEnd = src.indexOf(">", i);
    const open = src.slice(i, openEnd + 1);
    // find matching close
    let depth = 1, j = openEnd + 1;
    const re = new RegExp(`<${tag}\\b|</${tag}>`, "g");
    re.lastIndex = j;
    let m;
    while ((m = re.exec(src))) {
      depth += m[0].startsWith("</") ? -1 : 1;
      if (depth === 0) break;
    }
    const inner = src.slice(openEnd + 1, m.index);
    i = m.index + tag.length + 3;
    if (tag === "sc-for") {
      const list = get(scope, open.match(/list="\{\{([^}]+)\}\}"/)[1]);
      const as = open.match(/as="(\w+)"/)[1];
      for (const item of list ?? []) out += render(inner, { ...scope, [as]: item });
    } else {
      const expr = open.match(/value="\{\{([^}]+)\}\}"/)[1].trim();
      if (expr === "notBurned") out += `<div class="l-chat-only">${render(inner, scope)}</div>`;
      else if (expr === "burned") out += `<div class="l-burn-only">${render(inner, scope)}</div>`;
      else if (get(scope, expr)) out += render(inner, scope);
    }
  }
  return out;
}

// Blob paths also live in the design's data (logos in the cube, demo rows, catalogue, integrations,
// burn log), so map them after rendering, not only in the static body.
let markup = blob(render(body, data));
if (markup.includes("/_blob/")) throw new Error("unmapped /_blob/ path left in the markup");

// Theme islands. The landing follows the user's theme, but some surfaces are fixed brand pieces:
// ink bands (background ink + paper text) and violet/lime fills, whose text is always ink.
// They get data-theme="light", which re-declares the Paper tokens on that element (globals.css),
// so they look the same in both themes. A top-level island's own border and shadow use --edge
// (the page's line colour, inherited from .ab-landing) so its outline still flips with the theme.
const ISLAND = /(^|;)\s*background: (#0a0a0a; color: #ebe9e9|#a56cfe|#d0f500)\b/;
const VOID = new Set(["img", "br", "hr", "input", "meta", "link", "source", "wbr"]);
const stack = [];
const edge = (style) => style.split(";").map((d) => (/^\s*(border[\w-]*|box-shadow|outline)\s*:/.test(d) ? d.replace(/#0a0a0a/g, "var(--edge)") : d)).join(";");
markup = markup.replace(/<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|[^>"])*)>/g, (m, close, tag, attrs) => {
  if (close) {
    const top = stack.pop();
    if (!top || top.tag !== tag) throw new Error(`unbalanced </${tag}> (open: ${top?.tag})`);
    return m;
  }
  const style = /style="([^"]*)"/.exec(attrs)?.[1] ?? "";
  const island = ISLAND.test(style);
  const nested = stack.some((t) => t.island);
  let out = m;
  if (island) {
    if (!nested) out = out.replace(/style="([^"]*)"/, (_, st) => `style="${edge(st)}"`);
    out = out.replace(/^<([\w-]+)/, '<$1 data-theme="light"');
  }
  if (!VOID.has(tag.toLowerCase()) && !attrs.trimEnd().endsWith("/")) stack.push({ tag, island });
  return out;
});
if (stack.length) throw new Error(`unclosed tags: ${stack.map((t) => t.tag).join(",")}`);

// Contrast fixes found by scripts/e2e-landing.mjs:
// - skyline caption sits on the pixel blocks (and partly on paper on phones): give it an ink plate.
// - red on urgent-soft / surface-sunk is ~4.3:1 in Paper: use solid red chips with paper text.
// - the dimmed (35%) action rows are a preview of the burned state; hidden from assistive tech until shown.
const fix = (from, to) => { if (!markup.includes(from)) throw new Error(`fix target missing: ${from.slice(0, 60)}`); markup = markup.replaceAll(from, to); };
fix('<p style="position: absolute; right: 48px; bottom: 24px; margin: 0; max-width: 360px; color: #ebe9e9;', '<p style="position: absolute; right: 48px; bottom: 24px; margin: 0; max-width: 360px; background: #0a0a0a; padding: 8px 10px; color: #ebe9e9;');
fix("border: 1.5px solid #c8161d; background: #f6d3d4; color: #c8161d;", "border: 1.5px solid #c8161d; background: #c8161d; color: #ebe9e9;");
fix('<span style="color: #c8161d">−90</span>', '<span style="background: #c8161d; color: #ebe9e9; padding: 0 3px">−90</span>');
markup = markup.replace(/<div style="([^"]*opacity: var\(--burn-op\))">/g, '<div data-burn-ghost aria-hidden="true" style="$1">');
if (!markup.includes("data-burn-ghost")) throw new Error("burn demo rows not found");

// Responsive hooks (owner, 2026-12-10), styled in landing.css:
// - the skyline bleeds into the section padding (-48px); on phones the padding is 20px, so it gets a class to match,
//   and its caption drops below the blocks instead of sitting on them.
// - the "Six screens" heading had no line height (inherited 22px), so wrapped lines overlapped.
// - the extracted chips in "How it works" must not wrap ("REVIEW #412"): .drop is nowrap in landing.css.
fix('<div style="position: relative; margin: 8px -48px 0">', '<div class="l-skyline" style="position: relative; margin: 8px -48px 0">');
fix('<p style="position: absolute; right: 48px; bottom: 24px;', '<p class="l-skyline-cap" style="position: absolute; right: 48px; bottom: 24px;');
fix('font-weight: 600; font-size: 36px; letter-spacing: -0.035em">Six screens', 'font-weight: 600; font-size: 36px; line-height: 1.05; letter-spacing: -0.035em">Six screens');

// Top bar (owner, 2026-12-10): no mono clock/counter; a 3-column grid (logo | centred nav | toggle + OPEN THE APP),
// layout in landing.css (.l-header). Below 860px the nav and the right-hand pair move into the hamburger menu
// (LandingMenu portals its button and panel into [data-menu-slot]).
fix('<header style="display: flex; flex-wrap: wrap; align-items: center; gap: 16px 40px; padding: 28px 48px; max-width: 1440px; margin: 0 auto; box-sizing: border-box">', '<header class="l-header">');
markup = markup.replace(/\s*<span style="font-family: 'JetBrains Mono', monospace; font-size: 13px">[^<]*AM · \d+ apps · \d+ actions<\/span>/, "");
if (/AM · \d+ apps/.test(markup)) throw new Error("header clock text still present");
fix('<nav style="display: flex; flex-wrap: wrap; gap: 28px; font-size: 14px; flex: 1 1 auto; justify-content: center">', '<nav class="l-nav" aria-label="Sections">');
// Theme toggle slot in the top bar, before OPEN THE APP (ThemeSlot portals the React toggle into it).
fix('<a href="Dashboard.dc.html" class="brk" style="font-family: \'JetBrains Mono\', monospace; font-size: 13px; font-weight: 500; letter-spacing: .06em; color: #c8161d">OPEN THE APP ↗</a>', '<div class="l-head-end"><span data-theme-slot class="l-theme-slot"></span><a href="Dashboard.dc.html" class="brk l-open" style="font-family: \'JetBrains Mono\', monospace; font-size: 13px; font-weight: 500; letter-spacing: .06em; color: #c8161d">OPEN THE APP ↗</a><span data-menu-slot class="l-menu-slot"></span></div>');

// App logos always sit on white (design: AppLogo tile), also in the dark theme.
markup = markup.replace(/<img ([^>]*?)style="([^"]*?)background: #ffffff/g, '<img $1style="$2background: LOGO_BG');
markup = markup.replace(/background: #ffffff([^"]*)"><img src="https:\/\/logos\.composio\.dev/g, 'background: LOGO_BG$1"><img src="https://logos.composio.dev');

// Colours -> tokens. Theme-following everywhere except inside the islands above (Paper values there).
const COLOR = {
  "#ebe9e9": "var(--paper)", "#ffffff": "var(--surface)", "#0a0a0a": "var(--ink)", "#5e5b5e": "var(--ink-muted)", "#cfcccd": "var(--line-soft)",
  "#a56cfe": "var(--violet)", "#6a2fe0": "var(--violet-ink)", "#e3d3ff": "var(--violet-soft)", "#d0f500": "var(--lime)", "#c8161d": "var(--urgent)",
  "#f6d3d4": "var(--urgent-soft)", "#e0dede": "var(--surface-sunk)", "#c5221f": "var(--src-gmail)",
  "#2e2e2e": "var(--ink-line-soft)", "#9a979a": "var(--ink-ink-muted)", "#1f1f1f": "var(--ink-surface-sunk)",
};
markup = markup.replace(/#[0-9a-fA-F]{6}\b/g, (h) => {
  const t = COLOR[h.toLowerCase()];
  if (!t) throw new Error(`no token for ${h}`);
  return t;
});
markup = markup.replaceAll("LOGO_BG", "var(--logo-bg)");
markup = markup
  .replace(/'Inter Tight', sans-serif/g, "var(--font-display)")
  .replace(/Inter, 'Helvetica Neue', Arial, sans-serif/g, "var(--font-sans)")
  .replace(/'JetBrains Mono', monospace/g, "var(--font-mono)")
  .replace(/Inter, sans-serif/g, "var(--font-sans)");

// Links: prototype pages -> app routes.
markup = markup
  .replace(/href="Dashboard\.dc\.html"([^>]*)>(\[ TRY THE DEMO \])/g, 'href="/demo"$1>$2')
  .replace(/href="Dashboard\.dc\.html"([^>]*)>OPEN THE APP/g, 'href="/inbox"$1>OPEN THE APP')
  .replace(/href="Dashboard\.dc\.html"/g, 'href="/login?mode=signup"')
  .replace(/<a href="#" style="display: flex; align-items: center; gap: 10px; text-decoration: none">/, '<a href="/" style="display: flex; align-items: center; gap: 10px; text-decoration: none">')
  .replace(/<button type="button" onClick=""/g, '<button type="button" data-burn-toggle aria-pressed="false"');
const FOOT = { Inbox: "/inbox", "Action cards": "#cards", "Ask actionbox": "/ask", Pricing: "#pricing", Gmail: "#apps", GitHub: "#apps", "Google Calendar": "#apps", "Slack (soon)": "#apps", Docs: "https://github.com/amit-ksh/actionbox#readme", OpenUI: "https://www.openui.com", Composio: "https://composio.dev", "GitHub repo": "https://github.com/amit-ksh/actionbox", Terms: "/terms", Privacy: "/privacy", Refunds: "/refunds" };
markup = markup.replace(/<a href="#" style="color: var\(--paper\); text-decoration: none; font-size: 14px">([^<]+)<\/a>/g, (_, t) => `<a href="${FOOT[t] ?? "#"}" style="color: var(--paper); text-decoration: none; font-size: 14px">${t}</a>`);
if (!/<section data-theme="light" style="background: var\(--ink\); color: var\(--paper\); padding: 96px 48px">/.test(markup)) throw new Error("burn demo section not found");
markup = markup.replace(/<section data-theme="light" style="background: var\(--ink\); color: var\(--paper\); padding: 96px 48px">/, '<section data-burn-root data-theme="light" style="background: var(--ink); color: var(--paper); padding: 96px 48px">');
if (!markup.includes('<div aria-hidden="true" style="position: relative; width: 620px; height: 560px; flex: none">')) throw new Error("hero scene not found");
markup = markup.replace('<div aria-hidden="true" style="position: relative; width: 620px; height: 560px; flex: none">', '<div aria-hidden="true" class="l-scene" style="position: relative; width: 620px; height: 560px; flex: none">');
markup = markup.replace(/\n\s*\n/g, "\n");

mkdirSync("src/app/(marketing)", { recursive: true });
writeFileSync("src/app/(marketing)/landing-markup.ts", `// Generated by scripts/port-landing.mjs from design/canvas/project/Main.dc.html. Do not edit by hand.\nexport const LANDING_MARKUP = ${JSON.stringify(markup)};\n`);
console.log("landing markup", markup.length, "chars");
