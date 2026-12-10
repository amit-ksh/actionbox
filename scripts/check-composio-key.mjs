// Checks COMPOSIO_API_KEY from .env.local without printing it. Usage: node scripts/check-composio-key.mjs
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const key = env.COMPOSIO_API_KEY ?? "";
console.log(`key present: ${Boolean(key)}, prefix: ${key.slice(0, 3)}…, length: ${key.length}`);

const base = "https://backend.composio.dev/api/v3.1";
const probes = [
  ["connected accounts (read)", "/connected_accounts?limit=1"],
  ["auth configs (read)", "/auth_configs?limit=1"],
  ["toolkit gmail (read)", "/toolkits/gmail"],
  ["tool GMAIL_FETCH_EMAILS (read)", "/tools/GMAIL_FETCH_EMAILS"],
];
for (const [label, path] of probes) {
  const r = await fetch(base + path, { headers: { "x-api-key": key } });
  let note = "";
  if (!r.ok) note = " " + JSON.stringify(await r.json().catch(() => ({}))).slice(0, 160);
  console.log(`${label}: ${r.status}${note}`);
}
