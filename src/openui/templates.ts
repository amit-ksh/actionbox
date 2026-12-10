import type { FeedItem } from "@/lib/schemas";
import { dueLabel } from "@/lib/feed";

// Deterministic OpenUI Lang per ActionType: the fallback when generation fails or times out,
// the pre-rendered demo cards, and few-shot examples for the model.

/** Serialize a JS value as an OpenUI Lang literal. */
export function lit(v: unknown): string {
  if (v === null || v === undefined) return "null";
  if (typeof v === "string") return JSON.stringify(v);
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return `[${v.map(lit).join(", ")}]`;
  if (typeof v === "object") {
    return `{${Object.entries(v as Record<string, unknown>)
      .filter(([, x]) => x !== undefined)
      .map(([k, x]) => `${/^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : JSON.stringify(k)}: ${lit(x)}`)
      .join(", ")}}`;
  }
  return "null";
}

const s = (v: unknown, d = "") => (typeof v === "string" ? v : d);
const n = (v: unknown, d = 0) => (typeof v === "number" ? v : Number(v) || d);
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

function header(item: FeedItem) {
  return `header = CardHeader(${lit(item.source)}, ${lit(item.title)}, ${lit(item.why ?? item.summary)}, ${lit(item.priority)}, ${lit(dueLabel(item))})`;
}

function bar(item: FeedItem, primary: string, secondary: string[]) {
  return `bar = ActionBar(${primary}, [${secondary.join(", ")}], ${lit(item.id)}, ${lit(item.url)}, ${lit(item.source)})`;
}

function review(item: FeedItem) {
  const m = item.meta;
  const owner = s(m.owner), repo = s(m.repo), number = n(m.number);
  const checks = arr<{ name: string; status: string }>(m.checks);
  const checksState = checks.some((c) => c.status === "failing") ? "failing" : checks.some((c) => c.status === "pending") ? "pending" : "passing";
  return [
    "root = Card(header, body, bar)",
    header(item),
    `body = Section([pr${checks.length ? ", checks" : ""}${arr(m.files).length ? ", files" : ""}, review])`,
    `pr = PRSummary(${lit(item.title.replace(/^Review:\s*/i, ""))}, ${lit(`${owner}/${repo}`)}, ${number}, ${lit(s(m.author, "author"))}, ${n(m.additions)}, ${n(m.deletions)}, ${lit(checksState)}, ${lit(item.url)})`,
    checks.length ? `checks = ChecksList(${lit(checks)})` : "",
    arr(m.files).length ? `files = FileList(${lit(arr(m.files).slice(0, 5))})` : "",
    `$comment = ${lit(s(m.draft))}`,
    `review = ReviewBox("comment", $comment, "Review comment (optional)")`,
    `approve = ActionButton("Approve", @ApprovePR({itemId: ${lit(item.id)}, owner: ${lit(owner)}, repo: ${lit(repo)}, number: ${number}, comment: $comment}), "go", "Approve this pull request?")`,
    `changes = ActionButton("Request changes", @RequestChanges({itemId: ${lit(item.id)}, owner: ${lit(owner)}, repo: ${lit(repo)}, number: ${number}, comment: $comment}), "secondary", "Request changes with this comment?")`,
    bar(item, "approve", ["changes"]),
  ].filter(Boolean).join("\n");
}

function reply(item: FeedItem) {
  const m = item.meta;
  const drafts = (m.drafts ?? {}) as Record<string, string>;
  const options = Object.keys(drafts).length
    ? Object.entries(drafts).map(([label, text]) => ({ label, text }))
    : [{ label: "concise", text: s(m.draft, "Thanks, will do.") }];
  const first = options[0];
  const threadId = s(m.threadId), messageId = s(m.messageId);
  const label = s(m.primaryLabel, "Send reply");
  return [
    "root = Card(header, body, bar)",
    header(item),
    "body = Section([thread, tones, editor])",
    `thread = EmailThreadPreview(${lit(s(m.subject, item.title))}, ${lit(arr(m.messages).slice(-3))})`,
    `$tone = ${lit(first.label)}`,
    `$draft = ${lit(first.text)}`,
    `tones = ToneChips(${lit(options)}, $tone, $draft)`,
    `editor = DraftEditor("draft", $draft)`,
    `send = ActionButton(${lit(label)}, @SendReply({itemId: ${lit(item.id)}, threadId: ${lit(threadId)}, body: $draft, tone: $tone}), "primary", ${lit(`Send this reply to ${s(m.from, "them")}?`)})`,
    `archive = ActionButton("Archive", @ArchiveEmail({itemId: ${lit(item.id)}, messageId: ${lit(messageId)}}), "secondary")`,
    bar(item, "send", ["archive"]),
  ].join("\n");
}

function followUp(item: FeedItem) {
  const m = item.meta;
  return [
    "root = Card(header, body, bar)",
    header(item),
    "body = Section([thread, editor])",
    `thread = EmailThreadPreview(${lit(s(m.subject, item.title))}, ${lit(arr(m.messages).slice(-3))})`,
    `$draft = ${lit(s(m.draft, "Hi, a quick nudge on this. Thanks!"))}`,
    `editor = DraftEditor("draft", $draft, "Nudge, edit before sending")`,
    `nudge = ActionButton("Send nudge", @SendNudge({itemId: ${lit(item.id)}, threadId: ${lit(s(m.threadId))}, body: $draft}), "primary", "Send this nudge?")`,
    `done = ActionButton("Mark done", @MarkDone({itemId: ${lit(item.id)}}), "secondary")`,
    bar(item, "nudge", ["done"]),
  ].join("\n");
}

function conflict(item: FeedItem) {
  const m = item.meta;
  const slots = arr<{ label: string; start: string; end: string }>(m.slots);
  const first = slots[0];
  const events = arr<{ title: string; start: string; end: string; keep?: boolean }>(m.events);
  const moving = events.find((e) => e.keep === false);
  return [
    "root = Card(header, body, bar)",
    header(item),
    `body = Section([timeline${slots.length ? ", slots" : ""}])`,
    `timeline = ConflictTimeline(${lit(events)})`,
    `$slot = ${lit(first?.start ?? "")}`,
    `$slotEnd = ${lit(first?.end ?? "")}`,
    slots.length ? `slots = SlotPicker("slot", ${lit(slots)}, $slot, $slotEnd)` : "",
    `move = ActionButton(${lit(`Move ${moving?.title ?? "event"}`)}, @MoveEvent({itemId: ${lit(item.id)}, eventId: ${lit(s(m.eventId))}, start: $slot, end: $slotEnd}), "primary", "Move it to the picked slot?")`,
    `decline = ActionButton(${lit(`Decline ${moving?.title ?? "one"}`)}, @RSVP({itemId: ${lit(item.id)}, eventId: ${lit(s(m.eventId))}, response: "declined"}), "secondary", "Decline this event?")`,
    bar(item, "move", ["decline"]),
  ].filter(Boolean).join("\n");
}

function invite(item: FeedItem) {
  const m = item.meta;
  const id = lit(item.id), ev = lit(s(m.eventId));
  const event = `event = EventCard(${lit(item.title.replace(/^Invite:\s*/i, ""))}, ${lit(s(m.start, item.dueAt ?? ""))}, ${lit(s(m.end, item.dueAt ?? ""))}, ${lit(s(m.organizer))}, ${lit(arr(m.attendees))}${m.location ? `, ${lit(m.location)}` : ""})`;
  // A Gmail invite whose event is not on the user's calendar has no eventId: answer it in the app.
  if (!s(m.eventId)) {
    return [
      "root = Card(header, body, bar)",
      header(item),
      "body = Section([event])",
      event,
      `done = ActionButton("Mark done", @MarkDone({itemId: ${id}}), "primary")`,
      bar(item, "done", []),
    ].join("\n");
  }
  return [
    "root = Card(header, body, bar)",
    header(item),
    "body = Section([event])",
    event,
    `accept = ActionButton("Accept", @RSVP({itemId: ${id}, eventId: ${ev}, response: "accepted"}), "primary", "Accept this invite?")`,
    `decline = ActionButton("Decline", @RSVP({itemId: ${id}, eventId: ${ev}, response: "declined"}), "secondary", "Decline this invite?")`,
    `maybe = ActionButton("Maybe", @RSVP({itemId: ${id}, eventId: ${ev}, response: "tentative"}), "secondary")`,
    bar(item, "accept", ["decline", "maybe"]),
  ].join("\n");
}

function issue(item: FeedItem) {
  const m = item.meta;
  const owner = s(m.owner), repo = s(m.repo), number = n(m.number);
  const base = `itemId: ${lit(item.id)}, owner: ${lit(owner)}, repo: ${lit(repo)}, number: ${number}`;
  return [
    "root = Card(header, body, bar)",
    header(item),
    "body = Section([issue, box])",
    `issue = IssueCard(${lit(item.title.replace(/^Assigned:\s*/i, ""))}, ${lit(`${owner}/${repo}`)}, ${number}, ${lit(arr(m.labels))}, ${lit(s(m.body))}, ${lit(item.url)})`,
    `$comment = ${lit(s(m.draft))}`,
    `box = ReviewBox("comment", $comment, "Comment")`,
    `comment = ActionButton("Comment", @CommentIssue({${base}, comment: $comment}), "primary", "Post this comment?")`,
    `close = ActionButton("Close issue", @CloseIssue({${base}}), "secondary", "Close this issue?")`,
    bar(item, "comment", ["close"]),
  ].join("\n");
}

/** Lang action steps are positional: `@ApprovePR({itemId: x, owner: y})` -> `@ApprovePR(x, y)` (keys are written in param order). */
function positional(lang: string) {
  return lang.replace(/@(\w+)\(\{(.*?)\}\)/g, (_, name: string, args: string) => `@${name}(${args.replace(/(^|, )[A-Za-z_]\w*: /g, "$1")})`);
}

export function templateCard(item: FeedItem): string {
  return positional(build(item));
}

function build(item: FeedItem): string {
  switch (item.type) {
    case "review_requested":
      return review(item);
    case "reply_needed":
      return reply(item);
    case "follow_up":
      return followUp(item);
    case "calendar_conflict":
      return conflict(item);
    case "meeting_invite":
      return invite(item);
    case "issue_assigned":
      return issue(item);
  }
}
