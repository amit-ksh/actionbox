import "server-only";
import { OUTBOUND, type ActionRequest, type CardAction, type FeedItem } from "@/lib/schemas";
import { runTool, SLUGS } from "./composio";
import { findLogged, getItem, logAction, setStatus } from "./items";
import type { AppUser } from "./auth";

export class ActionError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** Every id in the action must match the stored item: the model can't target other threads, repos or events. */
export function assertIdsMatch(action: CardAction, item: FeedItem) {
  const m = item.meta as Record<string, unknown>;
  const p = action.params as Record<string, unknown>;
  const need = (key: string, metaKey = key) => {
    if (p[key] === undefined) return;
    if (String(p[key]) !== String(m[metaKey])) throw new ActionError(`${key} does not match this item`, 403);
  };
  switch (action.type) {
    case "SendReply":
    case "SendNudge":
      if (item.source !== "gmail") throw new ActionError("Not an email item", 403);
      need("threadId");
      break;
    case "ArchiveEmail":
      if (item.source !== "gmail") throw new ActionError("Not an email item", 403);
      need("messageId");
      break;
    case "ApprovePR":
    case "RequestChanges":
    case "CommentPR":
      if (item.type !== "review_requested") throw new ActionError("Not a pull request", 403);
      need("owner"); need("repo"); need("number");
      break;
    case "CommentIssue":
    case "CloseIssue":
      if (item.source !== "github") throw new ActionError("Not a GitHub item", 403);
      need("owner"); need("repo"); need("number");
      break;
    case "RSVP": {
      // Invites come from Calendar, or from a Gmail invitation email whose event the adapter found on the calendar.
      if (item.source !== "googlecalendar" && item.type !== "meeting_invite") throw new ActionError("Not a calendar item", 403);
      const ok = [m.eventId, m.otherEventId].filter(Boolean).map(String);
      if (!ok.includes(String(p.eventId))) throw new ActionError("eventId does not match this item", 403);
      break;
    }
    case "MoveEvent": {
      if (item.source !== "googlecalendar") throw new ActionError("Not a calendar item", 403);
      const ok = [m.eventId, m.otherEventId].filter(Boolean).map(String);
      if (!ok.includes(String(p.eventId))) throw new ActionError("eventId does not match this item", 403);
      break;
    }
  }
}

async function execute(user: AppUser, action: CardAction, item: FeedItem): Promise<unknown> {
  const m = item.meta as Record<string, unknown>;
  switch (action.type) {
    case "SendReply":
    case "SendNudge":
      return runTool(user.id, SLUGS.gmailReply, {
        thread_id: action.params.threadId,
        message_body: action.params.body,
        recipient_email: String(m.fromEmail ?? ""),
        user_id: "me",
        is_html: false,
      });
    case "ArchiveEmail":
      return runTool(user.id, SLUGS.gmailLabel, { message_id: action.params.messageId, add_label_ids: [], remove_label_ids: ["INBOX"], user_id: "me" });
    case "ApprovePR":
    case "RequestChanges":
    case "CommentPR":
      return runTool(user.id, SLUGS.ghReview, {
        owner: action.params.owner,
        repo: action.params.repo,
        pull_number: action.params.number,
        event: action.type === "ApprovePR" ? "APPROVE" : action.type === "RequestChanges" ? "REQUEST_CHANGES" : "COMMENT",
        body: action.params.comment || undefined,
      });
    case "CommentIssue":
      return runTool(user.id, SLUGS.ghComment, { owner: action.params.owner, repo: action.params.repo, issue_number: action.params.number, body: action.params.comment });
    case "CloseIssue":
      return runTool(user.id, SLUGS.ghUpdateIssue, { owner: action.params.owner, repo: action.params.repo, issue_number: action.params.number, state: "closed" });
    case "RSVP":
      return runTool(user.id, SLUGS.calPatch, { calendar_id: "primary", event_id: action.params.eventId, rsvp_response: action.params.response });
    case "MoveEvent":
      return runTool(user.id, SLUGS.calPatch, { calendar_id: "primary", event_id: action.params.eventId, start_time: action.params.start, end_time: action.params.end });
    default:
      return null;
  }
}

/** Validated request -> idempotency -> ownership + id check -> confirm -> execute -> log -> update item. */
export async function runAction(user: AppUser, req: ActionRequest) {
  const { action, confirmed, idempotencyKey } = req;
  const prior = await findLogged(user, idempotencyKey);
  if (prior) return { ok: prior.ok, duplicate: true, status: undefined };

  const item = await getItem(user, action.params.itemId);
  if (!item) throw new ActionError("Item not found", 404);
  assertIdsMatch(action, item);
  if (OUTBOUND.has(action.type) && !confirmed) throw new ActionError("This action sends something. Confirm it first.", 428);

  if (action.type === "Snooze") {
    if (Number.isNaN(Date.parse(action.params.until))) throw new ActionError("Bad snooze time");
    await setStatus(user, item.id, "snoozed", action.params.until);
    await logAction(user, { itemId: item.id, action: action.type, args: action.params, result: null, ok: true, idempotencyKey });
    return { ok: true, status: "snoozed" as const };
  }
  if (action.type === "Dismiss") {
    await setStatus(user, item.id, "dismissed");
    await logAction(user, { itemId: item.id, action: action.type, args: action.params, result: null, ok: true, idempotencyKey });
    return { ok: true, status: "dismissed" as const };
  }
  if (action.type === "MarkDone") {
    await setStatus(user, item.id, "done");
    await logAction(user, { itemId: item.id, action: action.type, args: action.params, result: null, ok: true, idempotencyKey });
    return { ok: true, status: "done" as const };
  }

  if (user.demo) {
    // Demo mode: simulated, succeeds after 600 ms, never calls Composio.
    await new Promise((r) => setTimeout(r, 600));
    await setStatus(user, item.id, "done", undefined, action.type);
    return { ok: true, status: "done" as const, simulated: true };
  }

  try {
    const result = await execute(user, action, item);
    await logAction(user, { itemId: item.id, action: action.type, args: action.params, result: summarize(result), ok: true, idempotencyKey });
    await setStatus(user, item.id, "done");
    return { ok: true, status: "done" as const };
  } catch (err) {
    await logAction(user, { itemId: item.id, action: action.type, args: action.params, result: { error: (err as Error).message }, ok: false, idempotencyKey });
    console.error(`action ${action.type} failed:`, String((err as Error).message).slice(0, 300));
    // The upstream message stays in action_log and the server log; the client gets a short human message.
    throw new ActionError("That didn't go through in the app. Try again in a moment.", 502);
  }
}

function summarize(v: unknown) {
  try {
    const s = JSON.stringify(v);
    return s && s.length > 2000 ? { truncated: s.slice(0, 2000) } : v;
  } catch {
    return null;
  }
}
