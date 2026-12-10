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

let markup = render(blob(body), data);

// Colours -> tokens (the landing always renders in the light "Paper" theme; ink sections use the Ink values).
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
const FOOT = { Inbox: "/inbox", "Action cards": "#cards", "Ask actionbox": "/ask", Pricing: "#pricing", Gmail: "#apps", GitHub: "#apps", "Google Calendar": "#apps", "Slack (soon)": "#apps", Docs: "https://github.com", OpenUI: "https://www.openui.com", Composio: "https://composio.dev", "GitHub repo": "https://github.com" };
markup = markup.replace(/<a href="#" style="color: var\(--paper\); text-decoration: none; font-size: 14px">([^<]+)<\/a>/g, (_, t) => `<a href="${FOOT[t] ?? "#"}" style="color: var(--paper); text-decoration: none; font-size: 14px">${t}</a>`);
markup = markup.replace(/<section style="background: var\(--ink\); color: var\(--paper\); padding: 96px 48px">/, '<section data-burn-root style="background: var(--ink); color: var(--paper); padding: 96px 48px">');
markup = markup.replace('<div aria-hidden="true" style="position: relative; width: 620px; height: 560px; flex: none">', '<div aria-hidden="true" class="l-scene" style="position: relative; width: 620px; height: 560px; flex: none">');
markup = markup.replace(/\n\s*\n/g, "\n");

mkdirSync("src/app/(marketing)", { recursive: true });
writeFileSync("src/app/(marketing)/landing-markup.ts", `// Generated by scripts/port-landing.mjs from design/canvas/project/Main.dc.html. Do not edit by hand.\nexport const LANDING_MARKUP = ${JSON.stringify(markup)};\n`);
console.log("landing markup", markup.length, "chars");
