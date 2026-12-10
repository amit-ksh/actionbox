// Ticks backlog tasks: node scripts/tick.mjs T-05 T-12 ...
import { readFileSync, writeFileSync } from "node:fs";
const f = "docs/10-task-backlog.md";
let t = readFileSync(f, "utf8");
for (const id of process.argv.slice(2)) t = t.replace(`- [ ] **${id} `, `- [x] **${id} `);
writeFileSync(f, t);
console.log((t.match(/- \[x\]/g) ?? []).length, "ticked");
