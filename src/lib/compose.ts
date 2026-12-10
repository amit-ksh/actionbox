// Composer helpers shared by the browser and the server: @mentions, the compose card's flat
// fields <-> ComposeAction, and the supported-action hints. No React and no server imports here.
import { ComposeAction, ComposeApp, type ComposeRunType } from "./schemas";

/** Aliases people type for an app. The token inserted by the picker is always the slug. */
export const MENTION_ALIASES: Record<string, string> = {
  mail: "gmail",
  email: "gmail",
  calendar: "googlecalendar",
  gcal: "googlecalendar",
  cal: "googlecalendar",
  gh: "github",
};

/** What each supported app can do, shown as hints under the command bar and in the picker. */
export const COMPOSE_HINTS: Record<ComposeApp, { name: string; does: string; example: string }> = {
  gmail: { name: "Gmail", does: "Send an email", example: "@gmail email priya@acme.com the Q1 deck link" },
  googlecalendar: { name: "Google Calendar", does: "Create an event", example: "@googlecalendar 30 min with sam@acme.com tomorrow 10am" },
  github: { name: "GitHub", does: "Open an issue", example: "@github issue in acme/api: login button broken on Safari" },
  jira: { name: "Jira", does: "Create an issue", example: "@jira bug: export times out for large files" },
  clickup: { name: "ClickUp", does: "Create a task", example: "@clickup task: draft launch post, due Friday" },
};

export const isComposeApp = (slug: string): slug is ComposeApp => ComposeApp.safeParse(slug).success;

/** Resolves a typed mention (slug or alias, any case) to a toolkit slug. */
export function resolveMention(word: string): string {
  const w = word.toLowerCase();
  return MENTION_ALIASES[w] ?? w;
}

const MENTION_RE = /(^|[\s(])@([a-z0-9_]{1,60})(?=$|[\s.,:;!?)])/gi;

/** Every @app in the text, in order, de-duplicated (slugs, aliases resolved). Emails like a@b.com are not mentions. */
export function parseMentions(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(MENTION_RE)) {
    const slug = resolveMention(m[2]);
    if (!out.includes(slug)) out.push(slug);
  }
  return out;
}

/** Text with the @mentions removed (what the model reads as the request). */
export function stripMentions(text: string): string {
  return text.replace(MENTION_RE, "$1").replace(/\s{2,}/g, " ").trim();
}

const SPOKEN: [RegExp, string][] = [
  [/google\s*calendar|g\s*cal|calendar/, "googlecalendar"],
  [/g\s*mail|gmail/, "gmail"],
  [/git\s*hub|github/, "github"],
  [/jira|gira/, "jira"],
  [/click\s*up|clickup/, "clickup"],
];
/**
 * Speech has no "@": a transcript that starts with "At Gmail, ..." (or "at google calendar") becomes "@gmail ...".
 * Only a leading mention is rewritten, so "meet at github HQ" in the middle of a sentence stays as said.
 */
export function spokenMentions(text: string): string {
  for (const [re, slug] of SPOKEN) {
    const m = new RegExp(`^\\s*at\\s+(?:${re.source})\\b[\\s,.:;]*([\\s\\S]*)$`, "i").exec(text);
    if (m) return `@${slug} ${m[1].trim()}`.trim();
  }
  return text.trim();
}

/**
 * The mention being typed at the caret: `@gm|` -> { start: index of "@", query: "gm" }.
 * Null when the caret is not inside a mention (or the "@" is part of an email address).
 */
export function activeMention(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const m = before.match(/(^|[\s(])@([a-z0-9_]{0,60})$/i);
  if (!m) return null;
  return { start: caret - m[2].length - 1, query: m[2].toLowerCase() };
}

/** Replaces the mention being typed with `@slug ` and returns the new text and caret. */
export function insertMention(text: string, start: number, caret: number, slug: string): { text: string; caret: number } {
  const after = text.slice(caret).replace(/^[a-z0-9_]*/i, "");
  const token = `@${slug} `;
  const next = text.slice(0, start) + token + after.replace(/^\s+/, "");
  return { text: next, caret: start + token.length };
}

/** Filters picker options by the typed query (slug or name prefix first, then substring). */
export function filterApps<T extends { toolkit: string; name: string }>(apps: T[], query: string): T[] {
  const q = query.toLowerCase();
  if (!q) return apps;
  const score = (a: T) => {
    const s = a.toolkit.toLowerCase(), n = a.name.toLowerCase();
    if (s.startsWith(q) || n.startsWith(q)) return 0;
    if (s.includes(q) || n.includes(q)) return 1;
    return Object.entries(MENTION_ALIASES).some(([alias, slug]) => slug === a.toolkit && alias.startsWith(q)) ? 2 : 3;
  };
  return apps.filter((a) => score(a) < 3).sort((a, b) => score(a) - score(b));
}

/* ---------- compose card fields ---------- */

/**
 * The compose card keeps every field as a string (inputs bind to $vars). These are the names the card's
 * ConfirmCompose action passes, in this order. `target` = GitHub "owner/repo", Jira project key or ClickUp list id;
 * `kind` = Jira issue type or GitHub labels (comma separated).
 */
export const CARD_FIELDS = ["kind", "to", "cc", "subject", "body", "title", "start", "end", "attendees", "location", "timezone", "meet", "target", "issueType", "due"] as const;
export type CardFields = Partial<Record<(typeof CARD_FIELDS)[number], string | boolean | null | undefined>>;

/** "a@x.com, b@y.com; c@z.com" -> ["a@x.com", "b@y.com", "c@z.com"]. */
export function splitList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String).map((s) => s.trim()).filter(Boolean);
  return String(v ?? "").split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
}

const str = (v: unknown) => (v == null ? "" : String(v)).trim();
const opt = (v: unknown) => str(v) || undefined;

/** Builds a ComposeAction from the card's fields and validates it. The server validates again. */
export function fieldsToAction(f: CardFields): ReturnType<typeof ComposeAction.safeParse> {
  const kind = str(f.kind) as ComposeRunType;
  let raw: unknown;
  switch (kind) {
    case "gmail.send_email": {
      const cc = splitList(f.cc);
      raw = { type: kind, params: { to: splitList(f.to), ...(cc.length ? { cc } : {}), subject: str(f.subject), body: str(f.body) } };
      break;
    }
    case "googlecalendar.create_event": {
      const attendees = splitList(f.attendees);
      raw = {
        type: kind,
        params: {
          title: str(f.title), start: str(f.start), end: str(f.end), timezone: str(f.timezone),
          ...(attendees.length ? { attendees } : {}), description: opt(f.body), location: opt(f.location), add_meet: f.meet === true || f.meet === "true",
        },
      };
      break;
    }
    case "github.create_issue": {
      const [owner = "", repo = ""] = str(f.target).split("/");
      const labels = splitList(f.issueType);
      raw = { type: kind, params: { owner, repo, title: str(f.title), body: opt(f.body), ...(labels.length ? { labels } : {}) } };
      break;
    }
    case "jira.create_issue":
      raw = { type: kind, params: { project_key: str(f.target), summary: str(f.title), description: opt(f.body), issue_type: str(f.issueType) } };
      break;
    case "clickup.create_task":
      raw = { type: kind, params: { list_id: str(f.target), name: str(f.title), description: opt(f.body), due_date: opt(f.due) } };
      break;
    default:
      raw = { type: kind, params: {} };
  }
  return ComposeAction.safeParse(raw);
}

/** First validation problem as a short sentence for the UI. */
export function firstIssue(err: { issues: { message: string; path: PropertyKey[] }[] }): string {
  const i = err.issues[0];
  if (!i) return "Check the fields.";
  if (/^Invalid (email|input)/i.test(i.message) || i.message.startsWith("Invalid")) {
    const field = i.path.filter((p) => typeof p === "string" && p !== "params").join(" ");
    return field ? `Check ${field.replace(/_/g, " ")}.` : "Check the fields.";
  }
  return i.message.endsWith(".") ? i.message : `${i.message}.`;
}

/** "1 person" / "3 people" for the inline send confirmation. */
export const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

/** Short success text for the toast. */
export const COMPOSE_DONE: Record<ComposeRunType, string> = {
  "gmail.send_email": "Email sent",
  "googlecalendar.create_event": "Event created",
  "github.create_issue": "Issue opened",
  "jira.create_issue": "Jira issue created",
  "clickup.create_task": "ClickUp task created",
};
