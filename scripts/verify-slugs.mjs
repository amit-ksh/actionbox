// T-06: verifies every Composio tool slug used in src/ exists, and prints its input parameter names.
// Usage: node scripts/verify-slugs.mjs   (reads COMPOSIO_API_KEY from .env.local, never prints it)
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const slugs = new Set();
for (const f of walk("src").filter((f) => /\.tsx?$/.test(f))) {
  for (const m of readFileSync(f, "utf8").matchAll(/"((?:GMAIL|GITHUB|GOOGLECALENDAR|JIRA|CLICKUP)_[A-Z_]+)"/g)) slugs.add(m[1]);
}
let bad = 0;
for (const slug of [...slugs].sort()) {
  const r = await fetch(`https://backend.composio.dev/api/v3.1/tools/${slug}`, { headers: { "x-api-key": env.COMPOSIO_API_KEY } });
  if (!r.ok) { bad++; console.log(`✗ ${slug}: ${r.status}`); continue; }
  const t = await r.json();
  const p = t.input_parameters ?? {};
  const req = new Set(p.required ?? []);
  const params = Object.keys(p.properties ?? {}).map((k) => (req.has(k) ? `${k}*` : k));
  console.log(`✓ ${slug} (${params.join(", ")})`);
}
console.log(bad ? `${bad} slug(s) not found` : `all ${slugs.size} slugs verified`);
