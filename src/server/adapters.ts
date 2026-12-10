import "server-only";
import type { RawEvent, Source } from "@/lib/schemas";
import { runTool, SLUGS } from "./composio";

// Adapters: source app -> RawEvent[]. Parsing is defensive: Composio responses vary by tool version.
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const list = (v: unknown): Obj[] => (Array.isArray(v) ? (v as Obj[]) : []);
const clip = (t: string, n = 4000) => (t.length > n ? t.slice(0, n) : t);

function firstList(data: Obj, keys: string[]): Obj[] {
  for (const k of keys) {
    const v = data[k];
    if (Array.isArray(v)) return v as Obj[];
    const inner = o(v);
    for (const k2 of keys) if (Array.isArray(inner[k2])) return inner[k2] as Obj[];
  }
  return [];
}

const NEWSLETTER = /(unsubscribe|newsletter|no-?reply|digest|notifications?@|marketing|promo)/i;

/* Gmail: unread or important inbox threads where the last message is not from the user (FR-3). */
export async function fetchGmail(userId: string): Promise<RawEvent[]> {
  let me = "";
  try {
    me = str(o(await runTool(userId, SLUGS.gmailProfile, { user_id: "me" })).emailAddress).toLowerCase();
  } catch {
    /* optional */
  }
  const data = await runTool(userId, SLUGS.gmailFetch, {
    user_id: "me",
    query: "in:inbox (is:unread OR is:important) newer_than:7d -category:promotions -category:social",
    max_results: 25,
    include_payload: false,
    verbose: false,
  });
  const msgs = firstList(data, ["messages", "emails", "data"]);
  const byThread = new Map<string, Obj>();
  for (const m of msgs) {
    const t = str(m.threadId ?? m.thread_id ?? m.messageId);
    const prev = byThread.get(t);
    const ts = Date.parse(str(m.messageTimestamp ?? m.date ?? m.internalDate)) || 0;
    const pts = prev ? Date.parse(str(prev.messageTimestamp ?? prev.date ?? prev.internalDate)) || 0 : -1;
    if (!prev || ts >= pts) byThread.set(t, m);
  }
  const out: RawEvent[] = [];
  for (const [threadId, m] of byThread) {
    const sender = str(m.sender ?? m.from);
    if (me && sender.toLowerCase().includes(me)) continue; // last message is mine
    const subject = str(m.subject ?? o(m.preview).subject) || "(no subject)";
    const body = str(m.messageText ?? o(m.preview).body ?? m.snippet);
    const messageId = str(m.messageId ?? m.id);
    const at = new Date(Date.parse(str(m.messageTimestamp ?? m.date)) || Date.now()).toISOString();
    const fromName = sender.replace(/<.*>/, "").replace(/"/g, "").trim() || sender;
    const fromEmail = (sender.match(/<([^>]+)>/)?.[1] ?? sender).trim();
    out.push({
      source: "gmail",
      externalId: threadId,
      title: subject,
      body: clip(body),
      url: `https://mail.google.com/mail/u/0/#inbox/${threadId}`,
      people: [fromName],
      at,
      hint: NEWSLETTER.test(sender + " " + body.slice(0, 500)) ? undefined : "reply_needed",
      meta: {
        threadId, messageId, from: fromName, fromEmail, subject,
        labels: list(m.labelIds).map(str),
        messages: [{ from: fromName, at: at.slice(11, 16), snippet: clip(body.replace(/\s+/g, " "), 280) }],
      },
    });
  }
  return out;
}

/* GitHub: open PRs requesting my review, and open issues assigned to me. */
export async function fetchGithub(userId: string): Promise<RawEvent[]> {
  const meData = await runTool(userId, SLUGS.ghMe, {});
  const login = str(meData.login ?? o(meData.data).login ?? o(meData.user).login);
  const queries: { q: string; hint: RawEvent["hint"] }[] = [
    { q: `is:open is:pr review-requested:${login || "@me"} archived:false`, hint: "review_requested" },
    { q: `is:open is:issue assignee:${login || "@me"} archived:false`, hint: "issue_assigned" },
  ];
  const out: RawEvent[] = [];
  for (const { q, hint } of queries) {
    const data = await runTool(userId, SLUGS.ghSearch, { q, per_page: 20, sort: "updated", order: "desc" });
    for (const it of firstList(data, ["items", "data"])) {
      const url = str(it.html_url);
      const m = url.match(/github\.com\/([^/]+)\/([^/]+)\/(pull|issues)\/(\d+)/);
      if (!m) continue;
      const [, owner, repo, , num] = m;
      const number = Number(num);
      const meta: Obj = {
        owner, repo, number, author: str(o(it.user).login),
        labels: list(it.labels).map((l) => str(l.name)).filter(Boolean),
        body: clip(str(it.body).replace(/\s+/g, " "), 400),
        updatedAt: str(it.updated_at),
      };
      if (hint === "review_requested") {
        try {
          const pr = await runTool(userId, SLUGS.ghPull, { owner, repo, pull_number: number });
          const p = o(pr.data ?? pr);
          meta.additions = Number(p.additions) || 0;
          meta.deletions = Number(p.deletions) || 0;
          meta.headSha = str(o(p.head).sha);
        } catch {
          /* stats are optional */
        }
        try {
          const files = await runTool(userId, SLUGS.ghPullFiles, { owner, repo, pull_number: number, per_page: 5 });
          meta.files = firstList(files, ["files", "data", "items"]).slice(0, 5).map((f) => ({ path: str(f.filename), additions: Number(f.additions) || 0, deletions: Number(f.deletions) || 0 }));
        } catch {
          /* optional */
        }
      }
      out.push({
        source: "github",
        externalId: `${owner}/${repo}#${number}`,
        title: str(it.title),
        body: clip(str(it.body)),
        url,
        people: [str(o(it.user).login)],
        at: str(it.updated_at) || new Date().toISOString(),
        hint,
        meta,
      });
    }
  }
  return out;
}

/* Calendar: next 14 days, RSVP needsAction, plus overlapping accepted events (conflicts). */
export async function fetchCalendar(userId: string): Promise<RawEvent[]> {
  const now = new Date();
  const max = new Date(now.getTime() + 14 * 86_400_000);
  const data = await runTool(userId, SLUGS.calList, {
    calendarId: "primary",
    timeMin: now.toISOString(),
    timeMax: max.toISOString(),
    singleEvents: true,
    orderBy: "startTime",
    maxResults: 100,
  });
  const events = firstList(data, ["items", "events", "data"]).map((e) => {
    const me = list(e.attendees).find((a) => a.self === true);
    return {
      id: str(e.id),
      title: str(e.summary) || "(no title)",
      start: str(o(e.start).dateTime ?? o(e.start).date),
      end: str(o(e.end).dateTime ?? o(e.end).date),
      allDay: !o(e.start).dateTime,
      organizer: str(o(e.organizer).displayName ?? o(e.organizer).email),
      attendees: list(e.attendees).map((a) => str(a.displayName ?? a.email)).filter(Boolean),
      location: str(e.location),
      status: str(me?.responseStatus ?? (o(e.organizer).self ? "accepted" : "accepted")),
      url: str(e.htmlLink) || "https://calendar.google.com/calendar/r",
      description: str(e.description),
    };
  });
  const out: RawEvent[] = [];
  for (const e of events) {
    if (e.status !== "needsAction" || e.allDay) continue;
    out.push({
      source: "googlecalendar",
      externalId: `invite:${e.id}`,
      title: `Invite: ${e.title}`,
      body: clip(e.description),
      url: e.url,
      people: [e.organizer],
      at: e.start,
      hint: "meeting_invite",
      meta: { eventId: e.id, organizer: e.organizer, start: e.start, end: e.end, attendees: e.attendees.slice(0, 8), location: e.location || undefined, myStatus: e.status },
    });
  }
  const accepted = events.filter((e) => e.status === "accepted" && !e.allDay);
  for (let i = 0; i < accepted.length; i++) {
    for (let j = i + 1; j < accepted.length; j++) {
      const a = accepted[i], b = accepted[j];
      if (Date.parse(b.start) < Date.parse(a.end) && Date.parse(a.start) < Date.parse(b.end)) {
        const later = Date.parse(b.start) >= Date.parse(a.start) ? b : a;
        const keep = later === b ? a : b;
        const dur = Date.parse(later.end) - Date.parse(later.start);
        const slots = [];
        let t = Date.parse(keep.end);
        for (let k = 0; k < 3; k++) {
          const s = new Date(t), en = new Date(t + dur);
          const clash = accepted.some((x) => Date.parse(x.start) < en.getTime() && s.getTime() < Date.parse(x.end));
          if (!clash) slots.push({ label: s.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }), start: s.toISOString(), end: en.toISOString() });
          t += 30 * 60_000;
        }
        out.push({
          source: "googlecalendar",
          externalId: `conflict:${keep.id}:${later.id}`,
          title: `Conflict: ${keep.title} / ${later.title}`,
          body: "",
          url: later.url,
          people: [later.organizer],
          at: keep.start,
          hint: "calendar_conflict",
          meta: {
            eventId: later.id, otherEventId: keep.id,
            events: [{ title: keep.title, start: keep.start, end: keep.end, keep: true }, { title: later.title, start: later.start, end: later.end, keep: false }],
            slots,
          },
        });
      }
    }
  }
  return out;
}

export const ADAPTERS: Record<Source, (userId: string) => Promise<RawEvent[]>> = {
  gmail: fetchGmail,
  github: fetchGithub,
  googlecalendar: fetchCalendar,
};
