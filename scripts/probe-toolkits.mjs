// Probes the Composio toolkit catalogue (count, managed-auth share, shape) without printing the key.
// Usage: node scripts/probe-toolkits.mjs
import { readFileSync } from "node:fs";
import { Composio } from "@composio/core";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const c = new Composio({ apiKey: env.COMPOSIO_API_KEY });
const t0 = Date.now();
const list = await c.toolkits.get({ sortBy: "usage", limit: 1000 });
console.log("count", list.length, "ms", Date.now() - t0);
const managed = list.filter((t) => (t.composioManagedAuthSchemes ?? []).length > 0);
console.log("managed", managed.length, "noAuth", list.filter((t) => t.noAuth).length);
console.log(JSON.stringify(list.slice(0, 2), null, 1).slice(0, 1500));
console.log(list.slice(0, 30).map((t) => `${t.slug}:${(t.composioManagedAuthSchemes ?? []).join("/")}|${(t.authSchemes ?? []).join("/")}`).join("  "));
console.log("bad slugs", list.filter((t) => !/^[a-z0-9_]{2,60}$/.test(t.slug)).map((t) => t.slug).slice(0, 20));
