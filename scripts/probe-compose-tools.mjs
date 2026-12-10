// Composer: lists a toolkit's tools matching a word and prints the input schema of given slugs.
// Usage: node scripts/probe-compose-tools.mjs list jira project
//        node scripts/probe-compose-tools.mjs show GMAIL_SEND_EMAIL JIRA_CREATE_ISSUE
// Reads COMPOSIO_API_KEY from .env.local and never prints it.
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const H = { "x-api-key": env.COMPOSIO_API_KEY };
const [mode, ...rest] = process.argv.slice(2);

if (mode === "list") {
  const [toolkit, word = ""] = rest;
  let cursor = "";
  const out = [];
  for (let i = 0; i < 10; i++) {
    const u = new URL("https://backend.composio.dev/api/v3.1/tools");
    u.searchParams.set("toolkit_slug", toolkit);
    u.searchParams.set("limit", "200");
    if (cursor) u.searchParams.set("cursor", cursor);
    const r = await fetch(u, { headers: H });
    if (!r.ok) { console.log("list failed", r.status); break; }
    const j = await r.json();
    out.push(...(j.items ?? []));
    cursor = j.next_cursor ?? "";
    if (!cursor) break;
  }
  for (const t of out.filter((t) => t.slug.toLowerCase().includes(word.toLowerCase()))) console.log(t.slug);
  console.log(`(${out.length} tools in ${toolkit})`);
} else {
  for (const slug of rest) {
    const r = await fetch(`https://backend.composio.dev/api/v3.1/tools/${slug}`, { headers: H });
    if (!r.ok) { console.log(`✗ ${slug}: ${r.status}`); continue; }
    const t = await r.json();
    const p = t.input_parameters ?? {};
    const req = new Set(p.required ?? []);
    console.log(`✓ ${slug} [${(t.tags ?? []).join(",")}]`);
    for (const [k, v] of Object.entries(p.properties ?? {})) {
      const type = v.type ?? (v.anyOf ?? v.oneOf ?? []).map((x) => x.type).join("|");
      const items = v.items?.type ? `<${v.items.type}>` : "";
      console.log(`   ${req.has(k) ? "*" : " "} ${k}: ${type}${items}${v.enum ? ` enum(${v.enum.join("|")})` : ""}${v.default !== undefined ? ` default=${JSON.stringify(v.default)}` : ""} ${String(v.description ?? "").replace(/\s+/g, " ").slice(0, 140)}`);
    }
  }
}
