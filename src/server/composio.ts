import "server-only";
import { Composio } from "@composio/core";
import type { Source } from "@/lib/schemas";

// Every Composio tool the app may call. The LLM never picks a slug: executors map
// allow-listed CardActions onto these fixed names. Verify with scripts/verify-slugs.mjs.
export const SLUGS = {
  gmailFetch: "GMAIL_FETCH_EMAILS",
  gmailReply: "GMAIL_REPLY_TO_THREAD",
  gmailLabel: "GMAIL_ADD_LABEL_TO_EMAIL",
  gmailProfile: "GMAIL_GET_PROFILE",
  ghMe: "GITHUB_GET_THE_AUTHENTICATED_USER",
  ghSearch: "GITHUB_SEARCH_ISSUES_AND_PULL_REQUESTS",
  ghPull: "GITHUB_GET_A_PULL_REQUEST",
  ghPullFiles: "GITHUB_LIST_PULL_REQUESTS_FILES",
  ghReview: "GITHUB_CREATE_A_REVIEW_FOR_A_PULL_REQUEST",
  ghComment: "GITHUB_CREATE_AN_ISSUE_COMMENT",
  ghUpdateIssue: "GITHUB_UPDATE_AN_ISSUE",
  calList: "GOOGLECALENDAR_EVENTS_LIST",
  calPatch: "GOOGLECALENDAR_PATCH_EVENT",
  calFreeSlots: "GOOGLECALENDAR_FIND_FREE_SLOTS",
} as const;

let _c: Composio | null = null;
export function composio() {
  if (!process.env.COMPOSIO_API_KEY) throw new Error("COMPOSIO_API_KEY is not set");
  if (!_c) _c = new Composio({ apiKey: process.env.COMPOSIO_API_KEY });
  return _c;
}

export const composioConfigured = () => Boolean(process.env.COMPOSIO_API_KEY);

/**
 * Starts Composio's hosted OAuth for one toolkit. Composio user id = Amplify user id.
 * `link` carries the callback URL so the user comes back to Actionbox. The auth config is
 * COMPOSIO_AUTH_CONFIG_<TOOLKIT> when set, else the project's Composio-managed one (created once).
 */
const _authConfigs = new Map<string, string>();
async function authConfigFor(toolkit: Source): Promise<string> {
  const fromEnv = process.env[`COMPOSIO_AUTH_CONFIG_${toolkit.toUpperCase()}`];
  if (fromEnv) return fromEnv;
  const cached = _authConfigs.get(toolkit);
  if (cached) return cached;
  const c = composio();
  const list = await c.authConfigs.list({ toolkit, isComposioManaged: true, limit: 1 });
  const id = list.items[0]?.id ?? (await c.authConfigs.create(toolkit, { type: "use_composio_managed_auth" })).id;
  _authConfigs.set(toolkit, id);
  return id;
}

/**
 * Connects one toolkit. If the user already has an ACTIVE account for it at Composio, no new link is
 * made (link() would throw ComposioMultipleConnectedAccountsError) and `alreadyConnected` is true.
 */
export async function authorize(
  userId: string,
  toolkit: Source,
  callbackUrl: string,
): Promise<{ id: string; redirectUrl: string | null; alreadyConnected: boolean }> {
  const active = async () => (await listAccounts(userId)).find((a) => a.toolkit === toolkit && a.status === "ACTIVE");
  const existing = await active();
  if (existing) return { id: existing.id, redirectUrl: null, alreadyConnected: true };
  try {
    const req = await composio().connectedAccounts.link(userId, await authConfigFor(toolkit), { callbackUrl });
    return { id: req.id, redirectUrl: req.redirectUrl ?? null, alreadyConnected: false };
  } catch (err) {
    // Became active between the list and the link (e.g. a second tab): treat as connected.
    if ((err as { code?: string }).code === "TS-SDK::MULTIPLE_CONNECTED_ACCOUNTS") {
      const now = await active();
      if (now) return { id: now.id, redirectUrl: null, alreadyConnected: true };
    }
    throw err;
  }
}

export type RemoteAccount = { id: string; toolkit: string; status: string };
export async function listAccounts(userId: string): Promise<RemoteAccount[]> {
  const res = await composio().connectedAccounts.list({ userIds: [userId] });
  const items = (res as unknown as { items?: Array<Record<string, unknown>> }).items ?? [];
  return items.map((a) => ({
    id: String(a.id ?? a.nanoid ?? ""),
    toolkit: String((a.toolkit as { slug?: string } | undefined)?.slug ?? a.toolkitSlug ?? "").toLowerCase(),
    status: String(a.status ?? "").toUpperCase(),
  }));
}

export async function deleteAccount(id: string) {
  await composio().connectedAccounts.delete(id);
}

export class ToolError extends Error {}

export async function runTool(userId: string, slug: string, args: Record<string, unknown>) {
  const res = await composio().tools.execute(slug, {
    userId,
    arguments: args,
    dangerouslySkipVersionCheck: true,
  } as Parameters<Composio["tools"]["execute"]>[1]);
  if (!res.successful) throw new ToolError(res.error ?? `${slug} failed`);
  return res.data as Record<string, unknown>;
}
