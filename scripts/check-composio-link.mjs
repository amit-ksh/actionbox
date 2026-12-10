// T-06: checks that each toolkit gets a Composio-managed auth config and a hosted sign-in link
// with our callback URL, for a throwaway user id. Cleans up the pending connection afterwards.
import { readFileSync } from "node:fs";
import { Composio } from "@composio/core";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const c = new Composio({ apiKey: env.COMPOSIO_API_KEY });
const user = `kiro-check-${Date.now()}`;
for (const toolkit of ["gmail", "github", "googlecalendar"]) {
  try {
    const list = await c.authConfigs.list({ toolkit, isComposioManaged: true, limit: 1 });
    let id = list.items[0]?.id;
    const created = !id;
    if (!id) id = (await c.authConfigs.create(toolkit, { type: "use_composio_managed_auth" })).id;
    const req = await c.connectedAccounts.link(user, id, { callbackUrl: "https://example.com/connections?connected=" + toolkit });
    const host = req.redirectUrl ? new URL(req.redirectUrl).host : "none";
    console.log(`${toolkit}: auth config ${created ? "created" : "found"} (${id}), link -> ${host}`);
    if (req.id) await c.connectedAccounts.delete(req.id).catch(() => undefined);
  } catch (e) {
    console.log(`${toolkit}: ERROR ${String(e?.message ?? e).slice(0, 200)}`);
  }
}
