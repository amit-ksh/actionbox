import "./zod-config";
import { z } from "zod";

export const Source = z.enum(["gmail", "github", "googlecalendar"]);
export type Source = z.infer<typeof Source>;
export const ActionType = z.enum(["reply_needed", "review_requested", "issue_assigned", "meeting_invite", "calendar_conflict", "follow_up"]);
export type ActionType = z.infer<typeof ActionType>;
export const Priority = z.enum(["urgent", "high", "normal", "low"]);
export type Priority = z.infer<typeof Priority>;

export const RawEvent = z.object({
  source: Source,
  externalId: z.string(),
  title: z.string(),
  body: z.string().max(4000),
  url: z.string().url(),
  people: z.array(z.string()),
  at: z.string(),
  meta: z.record(z.string(), z.unknown()),
  /** Adapter's guess, used as a hint for the classifier and as the heuristic fallback. */
  hint: ActionType.optional(),
});
export type RawEvent = z.infer<typeof RawEvent>;

export const Classified = z.object({
  isAction: z.boolean(),
  type: ActionType.nullable(),
  title: z.string().max(120),
  summary: z.string().max(200),
  why: z.string().max(160),
  priority: Priority,
  dueAt: z.string().nullable(),
});
export type Classified = z.infer<typeof Classified>;

// Item ids are uuids (demo items use fixed uuids too).
const id = z.string().uuid();
export const CardAction = z.discriminatedUnion("type", [
  z.object({ type: z.literal("SendReply"), params: z.object({ itemId: id, threadId: z.string(), body: z.string().min(1).max(5000), tone: z.string().optional() }) }),
  z.object({ type: z.literal("ArchiveEmail"), params: z.object({ itemId: id, messageId: z.string() }) }),
  z.object({ type: z.literal("ApprovePR"), params: z.object({ itemId: id, owner: z.string(), repo: z.string(), number: z.number(), comment: z.string().max(5000).optional() }) }),
  z.object({ type: z.literal("RequestChanges"), params: z.object({ itemId: id, owner: z.string(), repo: z.string(), number: z.number(), comment: z.string().min(1).max(5000) }) }),
  z.object({ type: z.literal("CommentPR"), params: z.object({ itemId: id, owner: z.string(), repo: z.string(), number: z.number(), comment: z.string().min(1).max(5000) }) }),
  z.object({ type: z.literal("CommentIssue"), params: z.object({ itemId: id, owner: z.string(), repo: z.string(), number: z.number(), comment: z.string().min(1).max(5000) }) }),
  z.object({ type: z.literal("CloseIssue"), params: z.object({ itemId: id, owner: z.string(), repo: z.string(), number: z.number() }) }),
  z.object({ type: z.literal("RSVP"), params: z.object({ itemId: id, eventId: z.string(), response: z.enum(["accepted", "declined", "tentative"]) }) }),
  z.object({ type: z.literal("MoveEvent"), params: z.object({ itemId: id, eventId: z.string(), start: z.string(), end: z.string() }) }),
  z.object({ type: z.literal("SendNudge"), params: z.object({ itemId: id, threadId: z.string(), body: z.string().min(1).max(5000) }) }),
  z.object({ type: z.literal("Snooze"), params: z.object({ itemId: id, until: z.string() }) }),
  z.object({ type: z.literal("Dismiss"), params: z.object({ itemId: id }) }),
  z.object({ type: z.literal("MarkDone"), params: z.object({ itemId: id }) }),
]);
export type CardAction = z.infer<typeof CardAction>;
export const ActionRequest = z.object({ action: CardAction, confirmed: z.boolean(), idempotencyKey: z.string().min(8).max(100) });
export type ActionRequest = z.infer<typeof ActionRequest>;

/** Actions that send something to other people: the server requires `confirmed: true`. */
export const OUTBOUND = new Set<CardAction["type"]>(["SendReply", "ApprovePR", "RequestChanges", "CommentPR", "CommentIssue", "CloseIssue", "RSVP", "MoveEvent", "SendNudge"]);

/* ---------- Composer: actions the user starts from Actionbox (separate from CardAction) ---------- */

/** Apps the composer can start an action in. Every other connected app gets a `none` proposal. */
export const ComposeApp = z.enum(["gmail", "googlecalendar", "github", "jira", "clickup"]);
export type ComposeApp = z.infer<typeof ComposeApp>;

export const MAX_RECIPIENTS = 10;
const email = z.string().trim().toLowerCase().pipe(z.email());
const emails = (max: number) => z.array(email).max(max);
/** Local wall-clock time (`2026-12-12T10:00` or with seconds) or an ISO time with an offset. */
const isoTime = z.string().trim().pipe(z.union([z.iso.datetime({ local: true }), z.iso.datetime({ offset: true })]));
const isoDateOrTime = z.string().trim().pipe(z.union([z.iso.date(), z.iso.datetime({ local: true }), z.iso.datetime({ offset: true })]));
export const isTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};
const timeZone = z.string().trim().min(1).max(64).refine(isTimeZone, "Unknown time zone");
const ghName = z.string().trim().regex(/^[A-Za-z0-9_.-]{1,100}$/, "Not a GitHub name");
const label = z.string().trim().min(1).max(50);

export const ComposeAction = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("gmail.send_email"),
    params: z
      .object({
        to: emails(MAX_RECIPIENTS).min(1, "Add at least one recipient"),
        cc: emails(MAX_RECIPIENTS).optional(),
        subject: z.string().trim().min(1, "Add a subject").max(200),
        body: z.string().trim().min(1, "Write a message").max(5000),
      })
      .refine((p) => p.to.length + (p.cc?.length ?? 0) <= MAX_RECIPIENTS, `At most ${MAX_RECIPIENTS} recipients`),
  }),
  z.object({
    type: z.literal("googlecalendar.create_event"),
    params: z
      .object({
        title: z.string().trim().min(1, "Add a title").max(200),
        start: isoTime,
        end: isoTime,
        attendees: emails(MAX_RECIPIENTS).optional(),
        description: z.string().trim().max(5000).optional(),
        location: z.string().trim().max(300).optional(),
        timezone: timeZone,
        add_meet: z.boolean().optional(),
      })
      .refine((p) => Date.parse(p.end) > Date.parse(p.start), { message: "End must be after start", path: ["end"] }),
  }),
  z.object({
    type: z.literal("github.create_issue"),
    params: z.object({
      owner: ghName,
      repo: ghName,
      title: z.string().trim().min(1, "Add a title").max(256),
      body: z.string().trim().max(5000).optional(),
      labels: z.array(label).max(10).optional(),
    }),
  }),
  z.object({
    type: z.literal("jira.create_issue"),
    params: z.object({
      project_key: z.string().trim().regex(/^[A-Z][A-Z0-9_]{0,19}$/, "Pick a Jira project"),
      summary: z.string().trim().min(1, "Add a summary").max(255),
      description: z.string().trim().max(5000).optional(),
      issue_type: z.string().trim().min(1, "Pick an issue type").max(60),
    }),
  }),
  z.object({
    type: z.literal("clickup.create_task"),
    params: z.object({
      list_id: z.string().trim().regex(/^[A-Za-z0-9_-]{1,40}$/, "Pick a ClickUp list"),
      name: z.string().trim().min(1, "Add a name").max(200),
      description: z.string().trim().max(5000).optional(),
      due_date: isoDateOrTime.optional(),
    }),
  }),
  z.object({ type: z.literal("none"), params: z.object({ reason: z.string().max(300), question: z.string().max(300).optional() }) }),
]);
export type ComposeAction = z.infer<typeof ComposeAction>;
export type ComposeType = ComposeAction["type"];
/** Executable compose types (everything but `none`). */
export type ComposeRunType = Exclude<ComposeType, "none">;

/** The app each compose type runs in. */
export const COMPOSE_APP: Record<ComposeRunType, ComposeApp> = {
  "gmail.send_email": "gmail",
  "googlecalendar.create_event": "googlecalendar",
  "github.create_issue": "github",
  "jira.create_issue": "jira",
  "clickup.create_task": "clickup",
};

export const ComposeExecuteRequest = z.object({ action: ComposeAction, confirmed: z.literal(true), idempotencyKey: z.string().min(8).max(100) });
export type ComposeExecuteRequest = z.infer<typeof ComposeExecuteRequest>;

/** The item as the client sees it. */
export type FeedItem = {
  id: string;
  source: Source;
  type: ActionType;
  title: string;
  summary: string;
  why: string | null;
  priority: Priority;
  dueAt: string | null;
  url: string;
  meta: Record<string, unknown>;
  status: "open" | "snoozed" | "done" | "dismissed" | "closed";
  snoozedUntil: string | null;
  resolvedAt: string | null;
  createdAt: string;
  version: number;
};

export type Stats = { open: number; now: number; snoozed: number; burned: number; burnedWeek: number; minutesToday: number };
export type ConnectionInfo = { toolkit: Source; status: "initiated" | "active" | "failed" | "expired" | "none"; lastSyncAt: string | null };
/** A connected app outside the three core sources: connected at Composio, no sync or card actions yet. */
export type AppConnection = { toolkit: string; name: string; status: ConnectionInfo["status"] };
export type FeedResponse = { items: FeedItem[]; snoozed: FeedItem[]; burned: FeedItem[]; stats: Stats; connections: ConnectionInfo[]; apps: AppConnection[]; demo: boolean; syncedAt: string | null };
