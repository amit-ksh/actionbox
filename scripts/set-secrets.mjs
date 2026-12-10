// Sets cloud secrets from .env.local without printing them (value piped on stdin, no trailing newline).
// Usage: node scripts/set-secrets.mjs KEY [KEY...]   (targets preview and production)
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const aws = process.platform === "win32" ? "C:\\Program Files\\Amazon\\AWSCLIV2\\aws.exe" : "aws";
for (const key of process.argv.slice(2)) {
  if (!env[key]) { console.log(`${key}: empty in .env.local, skipped`); continue; }
  const r = spawnSync(aws, ["amplifygen3", "var", "set", key, "--secret", "-e", "preview", "-e", "production"], { input: env[key], encoding: "utf8" });
  console.log(`${key}: exit ${r.status} ${(r.stdout + r.stderr).replace(/\s+/g, " ").trim().slice(0, 120)}`);
}
