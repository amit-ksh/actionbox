// Composer: fixed Composio slugs and argument mapping for each allow-listed ComposeAction.
// The model never picks a slug or an argument name; it only fills ComposeAction fields, which are
// validated with Zod, re-validated on execute, and mapped here. Verified with scripts/verify-slugs.mjs
// (REST v3.1 GET /tools/{slug}) on 2026-12-11; required args are marked * in the comments.
import type { ComposeAction, ComposeRunType } from "@/lib/schemas";

export const COMPOSE_SLUGS = {
  /** recipient_email (alias to), extra_recipients, cc, subject, body, is_html, user_id. Needs a to/cc/bcc. */
  "gmail.send_email": "GMAIL_SEND_EMAIL",
  /** summary, start_datetime (YYYY-MM-DDTHH:MM:SS), end_datetime, timezone (IANA), attendees, create_meeting_room, send_updates. */
  "googlecalendar.create_event": "GOOGLECALENDAR_CREATE_EVENT",
  /** owner*, repo*, title*, body, labels. */
  "github.create_issue": "GITHUB_CREATE_AN_ISSUE",
  /** project_key*, summary*, issue_type*, description (plain text or Markdown). */
  "jira.create_issue": "JIRA_CREATE_ISSUE",
  /** list_id*, name*, description, due_date (unix ms), due_date_time. */
  "clickup.create_task": "CLICKUP_CREATE_TASK",
} as const satisfies Record<ComposeRunType, string>;

/** Read-only tools that turn missing ids into choices in the preview (never used to change anything). */
export const COMPOSE_LOOKUP_SLUGS = {
  githubRepos: "GITHUB_LIST_REPOSITORIES_FOR_THE_AUTHENTICATED_USER",
  jiraProjects: "JIRA_GET_ALL_PROJECTS",
  clickupTeams: "CLICKUP_GET_AUTHORIZED_TEAMS_WORKSPACES",
  clickupSpaces: "CLICKUP_GET_SPACES",
  clickupFolders: "CLICKUP_GET_FOLDERS",
  clickupFolderless: "CLICKUP_GET_FOLDERLESS_LISTS",
} as const;

/** "2026-12-12T10:00" -> "2026-12-12T10:00:00" (Calendar wants seconds); offset times pass through. */
export function withSeconds(t: string) {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(t) ? `${t}:00` : t;
}

/** ClickUp due dates are unix ms. A date alone becomes noon UTC that day (an all-day task). */
export function clickupDue(v: string): { due_date: number; due_date_time: boolean } | null {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(v);
  const ms = Date.parse(dateOnly ? `${v}T12:00:00Z` : v);
  return Number.isNaN(ms) ? null : { due_date: ms, due_date_time: !dateOnly };
}

type Run = Exclude<ComposeAction, { type: "none" }>;

/** The one Composio call for a validated action: a fixed slug and arguments built from known fields only. */
export function toToolCall(action: Run): { slug: string; args: Record<string, unknown> } {
  switch (action.type) {
    case "gmail.send_email": {
      const p = action.params;
      return {
        slug: COMPOSE_SLUGS[action.type],
        args: { recipient_email: p.to[0], extra_recipients: p.to.slice(1), cc: p.cc ?? [], subject: p.subject, body: p.body, is_html: false, user_id: "me" },
      };
    }
    case "googlecalendar.create_event": {
      const p = action.params;
      const attendees = p.attendees ?? [];
      return {
        slug: COMPOSE_SLUGS[action.type],
        args: {
          calendar_id: "primary",
          summary: p.title,
          start_datetime: withSeconds(p.start),
          end_datetime: withSeconds(p.end),
          timezone: p.timezone,
          attendees,
          ...(p.description ? { description: p.description } : {}),
          ...(p.location ? { location: p.location } : {}),
          create_meeting_room: p.add_meet === true,
          send_updates: attendees.length ? "all" : "none",
        },
      };
    }
    case "github.create_issue": {
      const p = action.params;
      return { slug: COMPOSE_SLUGS[action.type], args: { owner: p.owner, repo: p.repo, title: p.title, ...(p.body ? { body: p.body } : {}), ...(p.labels?.length ? { labels: p.labels } : {}) } };
    }
    case "jira.create_issue": {
      const p = action.params;
      return { slug: COMPOSE_SLUGS[action.type], args: { project_key: p.project_key, summary: p.summary, issue_type: p.issue_type, ...(p.description ? { description: p.description } : {}) } };
    }
    case "clickup.create_task": {
      const p = action.params;
      const due = p.due_date ? clickupDue(p.due_date) : null;
      return { slug: COMPOSE_SLUGS[action.type], args: { list_id: p.list_id, name: p.name, ...(p.description ? { description: p.description } : {}), ...(due ?? {}) } };
    }
  }
}

/** What action_log keeps: the app, a short title and counts. Never bodies, never recipient addresses. */
export function redactCompose(action: Run): Record<string, unknown> {
  const t = (s: string) => s.slice(0, 80);
  switch (action.type) {
    case "gmail.send_email":
      return { app: "gmail", title: t(action.params.subject), recipients: action.params.to.length, cc: action.params.cc?.length ?? 0, bodyChars: action.params.body.length };
    case "googlecalendar.create_event":
      return { app: "googlecalendar", title: t(action.params.title), start: action.params.start, end: action.params.end, timezone: action.params.timezone, attendees: action.params.attendees?.length ?? 0, add_meet: action.params.add_meet === true };
    case "github.create_issue":
      return { app: "github", title: t(action.params.title), owner: action.params.owner, repo: action.params.repo, labels: action.params.labels?.length ?? 0 };
    case "jira.create_issue":
      return { app: "jira", title: t(action.params.summary), project_key: action.params.project_key, issue_type: action.params.issue_type };
    case "clickup.create_task":
      return { app: "clickup", title: t(action.params.name), list_id: action.params.list_id, due: Boolean(action.params.due_date) };
  }
}

/** Depth-limited search for the first value under one of `keys` that passes `ok`. */
export function findDeep(v: unknown, keys: string[], ok: (x: unknown) => boolean, depth = 5): unknown {
  if (depth < 0 || v == null || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  for (const k of keys) if (k in o && ok(o[k])) return o[k];
  for (const x of Array.isArray(v) ? v : Object.values(o)) {
    const r = findDeep(x, keys, ok, depth - 1);
    if (r !== undefined) return r;
  }
  return undefined;
}

const https = (x: unknown) => typeof x === "string" && /^https:\/\/[^\s]+$/.test(x);

/** A link to what was created, from the tool's response (https only), for "Open in {app}". */
export function resultLink(action: Run, data: unknown): string | null {
  switch (action.type) {
    case "gmail.send_email":
      return "https://mail.google.com/mail/u/0/#sent";
    case "googlecalendar.create_event":
      return (findDeep(data, ["htmlLink"], https) as string | undefined) ?? "https://calendar.google.com/calendar/r";
    case "github.create_issue":
      return (findDeep(data, ["html_url"], https) as string | undefined) ?? `https://github.com/${action.params.owner}/${action.params.repo}/issues`;
    case "jira.create_issue": {
      const browse = findDeep(data, ["browse_url", "url", "link"], (x) => https(x) && String(x).includes("/browse/")) as string | undefined;
      if (browse) return browse;
      const self = findDeep(data, ["self"], https) as string | undefined;
      const key = findDeep(data, ["key"], (x) => typeof x === "string" && /^[A-Z][A-Z0-9_]*-\d+$/.test(x)) as string | undefined;
      return self && key ? `${new URL(self).origin}/browse/${key}` : null;
    }
    case "clickup.create_task":
      return (findDeep(data, ["url"], https) as string | undefined) ?? null;
  }
}
