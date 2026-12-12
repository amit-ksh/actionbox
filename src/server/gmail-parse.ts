import type { RawEvent } from "@/lib/schemas";

// Pure Gmail message -> RawEvent mapping (no network), so it can be unit-tested with fixtures.
// Input is one item of GMAIL_FETCH_EMAILS `messages`.
type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const list = (v: unknown): Obj[] => (Array.isArray(v) ? (v as Obj[]) : []);
const clip = (t: string, n = 4000) => (t.length > n ? t.slice(0, n) : t);

/** Bulk mail: never an action item, and never sent to the model. */
const BULK_SENDER = /(no-?reply|do-?not-?reply|newsletter|digest|notifications?@|marketing|promo|mailer-daemon|accounts\.google\.com)/i;
const BULK_TEXT = /\b(unsubscribe|manage (your )?(email )?preferences|view (it|this email) in (your )?browser)\b/i;
const BULK_LABELS = new Set(["CATEGORY_PROMOTIONS", "CATEGORY_SOCIAL", "CATEGORY_FORUMS", "SPAM"]);

export function isBulk(sender: string, labels: string[], text: string): boolean {
  if (labels.some((l) => BULK_LABELS.has(l))) return true;
  return BULK_SENDER.test(sender) || BULK_TEXT.test(text.slice(0, 3000));
}

/** Google Calendar invite subjects: "Invitation: Title @ Fri 11 Dec 2026 5pm - 6pm (IST) (guest@x.com)". */
const INVITE_SUBJECT = /^(?:updated invitation|invitation)(?: with note)?:\s*(.+?)\s+@\s+(.+?)\s*$/i;
const EMAIL_PARENS = /\s*\([^()]*@[^()]*\)/g;

/** Removes "(someone@example.com)" groups (Google appends the guest's address to invite subjects). */
export const stripAddresses = (s: string) => s.replace(EMAIL_PARENS, "").trim();

const TZ: Record<string, string> = {
  UTC: "+00:00", GMT: "+00:00", IST: "+05:30", PST: "-08:00", PDT: "-07:00", MST: "-07:00", MDT: "-06:00", CST: "-06:00", CDT: "-05:00",
  EST: "-05:00", EDT: "-04:00", BST: "+01:00", CET: "+01:00", CEST: "+02:00", EET: "+02:00", EEST: "+03:00", SGT: "+08:00", JST: "+09:00",
  AEST: "+10:00", AEDT: "+11:00", NZST: "+12:00", NZDT: "+13:00",
};
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function to24(t: string): { h: number; m: number } | null {
  const x = t.trim().toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!x) return null;
  let h = Number(x[1]);
  const m = Number(x[2] ?? 0);
  if (x[3] === "pm" && h < 12) h += 12;
  if (x[3] === "am" && h === 12) h = 0;
  return h < 24 && m < 60 ? { h, m } : null;
}

const DATE_RE = /(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?(?:\s+(\d{4}))?/;
const TIME_RE = /(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*$/i;

/**
 * Google invite times -> ISO start/end with offset. Undefined when not parseable. Handles
 * "Fri 11 Dec 2026 5pm - 6pm (IST)", "Fri 11 Dec 2026 5 - 6pm (IST)", a start without a year
 * (Google drops the current year) and an end on another day: "Tue 29 Dec 11:30pm - Wed 30 Dec 2026 1am (IST)".
 * `ref` (the email's date) picks the year when none is given.
 */
export function parseWhen(when: string, ref: Date = new Date()): { start: string; end: string } | undefined {
  const w = when.replace(/[–—⋅]/g, (c) => (c === "⋅" ? " " : "-"));
  const tz = w.match(/\(([A-Z]{2,5})\)/)?.[1] ?? w.match(/GMT([+-]\d{2}:\d{2})/)?.[1];
  if (!tz) return undefined;
  const off = tz.startsWith("+") || tz.startsWith("-") ? tz : TZ[tz];
  const body = w.replace(/\([^()]*\)/g, " ").replace(/GMT[+-]\d{2}:\d{2}/, " ").trim();
  const parts = body.split(/\s+-\s+|(?<=\d|am|pm)\s*-\s*(?=\d|[A-Za-z]{3})/i);
  if (parts.length !== 2 || !off) return undefined;
  const [left, right] = parts.map((p) => p.trim());
  const ld = left.match(DATE_RE), rd = right.match(DATE_RE);
  const lt = left.replace(DATE_RE, " ").match(TIME_RE)?.[1], rt = right.replace(DATE_RE, " ").match(TIME_RE)?.[1];
  if (!ld || !lt || !rt) return undefined;
  // "5 - 6pm": the end's am/pm applies to the start.
  const suffix = rt.match(/(am|pm)$/i)?.[1] ?? "";
  const s = to24(/(am|pm)$/i.test(lt) ? lt : lt + suffix), e = to24(rt);
  const sm = MONTHS.indexOf(ld[2].toLowerCase());
  const em = rd ? MONTHS.indexOf(rd[2].toLowerCase()) : sm;
  if (sm < 0 || em < 0 || !s || !e) return undefined;
  const pad = (n: number) => String(n).padStart(2, "0");
  // Year: the start's, else the end's, else the reference year (next year if that is > 2 months past).
  let year = Number(ld[3] ?? rd?.[3] ?? ref.getUTCFullYear());
  if (!ld[3] && rd?.[3] && em < sm) year -= 1; // "Thu 31 Dec 10pm - Fri 1 Jan 2027 1am"
  if (!ld[3] && !rd?.[3] && Date.UTC(year, sm, Number(ld[1])) < ref.getTime() - 60 * 86_400_000) year += 1;
  const sDay = `${year}-${pad(sm + 1)}-${pad(Number(ld[1]))}`;
  const eYear = rd?.[3] ? Number(rd[3]) : em < sm ? year + 1 : year;
  const eDay = rd ? `${eYear}-${pad(em + 1)}-${pad(Number(rd[1]))}` : sDay;
  const start = new Date(`${sDay}T${pad(s.h)}:${pad(s.m)}:00${off}`);
  let end = new Date(`${eDay}T${pad(e.h)}:${pad(e.m)}:00${off}`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return undefined;
  if (end <= start && !rd) end = new Date(end.getTime() + 86_400_000); // ends after midnight
  if (end <= start) return undefined;
  return { start: start.toISOString(), end: end.toISOString() };
}

/** Google Calendar event id from the invite's `eid` link (base64url of "<eventId> <calendarId>"). */
export function eventIdFromText(text: string): string | undefined {
  const eid = text.match(/calendar\.google\.com\/calendar\/[^\s"'<>]*[?&]eid=([A-Za-z0-9_-]+)/)?.[1];
  if (!eid) return undefined;
  try {
    const id = Buffer.from(eid, "base64url").toString("utf8").split(" ")[0];
    return /^[A-Za-z0-9_]{5,1024}$/.test(id) ? id : undefined;
  } catch {
    return undefined;
  }
}

export type InviteInfo = { title: string; when: string; eventId?: string; start?: string; end?: string; hasCalendarPart: boolean };

/** A Google Calendar invitation email, or null. Needs the subject pattern plus a calendar part, link or parseable time. */
export function parseInvite(m: Obj): InviteInfo | null {
  const subject = stripAddresses(str(m.subject ?? o(m.preview).subject));
  const sm = subject.match(INVITE_SUBJECT);
  if (!sm) return null;
  const text = str(m.messageText ?? o(m.preview).body);
  const mimes = [...list(m.attachmentList).map((a) => str(a.mimeType) + " " + str(a.filename)), ...partMimes(m.payload)].join(" ");
  const hasCalendarPart = /text\/calendar|application\/ics|\.ics\b/i.test(mimes);
  const eventId = eventIdFromText(text);
  const times = parseWhen(sm[2], ts(m) ? new Date(ts(m)) : new Date());
  if (!hasCalendarPart && !eventId && !times) return null;
  return { title: sm[1].trim(), when: sm[2].trim(), eventId, start: times?.start, end: times?.end, hasCalendarPart };
}

function partMimes(p: unknown, acc: string[] = []): string[] {
  const x = o(p);
  if (x.mimeType) acc.push(str(x.mimeType) + " " + str(x.filename));
  for (const c of list(x.parts)) partMimes(c, acc);
  return acc;
}

const ts = (m: Obj) => Date.parse(str(m.messageTimestamp ?? m.date ?? m.internalDate)) || 0;

/** Latest message per thread. */
export function latestPerThread(msgs: Obj[]): Map<string, Obj> {
  const byThread = new Map<string, Obj>();
  for (const m of msgs) {
    const t = str(m.threadId ?? m.thread_id ?? m.messageId);
    const prev = byThread.get(t);
    if (!prev || ts(m) >= ts(prev)) byThread.set(t, m);
  }
  return byThread;
}

/** One Gmail thread's latest message -> RawEvent, or null when the user sent it. */
export function gmailToEvent(m: Obj, me: string): RawEvent | null {
  const sender = str(m.sender ?? m.from);
  if (me && sender.toLowerCase().includes(me)) return null; // last message is mine
  const threadId = str(m.threadId ?? m.thread_id ?? m.messageId);
  const rawSubject = str(m.subject ?? o(m.preview).subject) || "(no subject)";
  const body = str(m.messageText || o(m.preview).body || m.snippet);
  const messageId = str(m.messageId ?? m.id);
  const at = new Date(ts(m) || Date.now()).toISOString();
  const fromName = sender.replace(/<.*>/, "").replace(/"/g, "").trim() || sender;
  const fromEmail = (sender.match(/<([^>]+)>/)?.[1] ?? sender).trim();
  const labels = list(m.labelIds).map(str);
  const url = `https://mail.google.com/mail/u/0/#inbox/${threadId}`;
  const base = { threadId, messageId, from: fromName, fromEmail, labels };

  const invite = parseInvite(m);
  if (invite) {
    return {
      source: "gmail",
      externalId: threadId,
      title: `Invite: ${invite.title}`,
      body: "",
      url,
      people: [fromName],
      at: invite.start ?? at,
      hint: "meeting_invite",
      meta: {
        ...base,
        subject: stripAddresses(rawSubject),
        organizer: fromName,
        attendees: [],
        when: invite.when,
        ...(invite.start ? { start: invite.start, end: invite.end } : {}),
        ...(invite.eventId ? { inviteEventId: invite.eventId } : {}),
        myStatus: "needsAction",
      },
    };
  }

  const bulk = isBulk(sender, labels, body);
  return {
    source: "gmail",
    externalId: threadId,
    title: rawSubject,
    body: clip(body),
    url,
    people: [fromName],
    at,
    hint: bulk ? undefined : "reply_needed",
    meta: {
      ...base,
      subject: rawSubject,
      ...(bulk ? { bulk: true } : {}),
      messages: [{ from: fromName, at: at.slice(11, 16), snippet: clip(body.replace(/\s+/g, " "), 280) }],
    },
  };
}
