/** Activity calendar: pure helpers shared by the API, the page and the tests. Days are local calendar days. */

export type ActivityEntry = {
  id: string;
  at: string;
  action: string;
  label: string;
  ok: boolean;
  title: string | null;
  toolkit: string | null;
};
export type ActivityResponse = { entries: ActivityEntry[]; since: string; demo: boolean };

export type HeatCell = { key: string; date: Date; count: number; level: 0 | 1 | 2 | 3 | 4; future: boolean };
export type Heatmap = { weeks: HeatCell[][]; months: { col: number; label: string }[]; total: number; activeDays: number; max: number };

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Local YYYY-MM-DD. */
export function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDays(d: Date, n: number) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
}

/** Monday of the week containing d (weeks run Mon–Sun). */
export function mondayOf(d: Date) {
  return addDays(d, -((d.getDay() + 6) % 7));
}

/** 0 for no activity, else 1–4. Small counts map one to one; larger ones scale against the busiest day. */
export function levelFor(count: number, max: number): HeatCell["level"] {
  if (count <= 0) return 0;
  if (max <= 4) return Math.min(4, count) as HeatCell["level"];
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4))) as HeatCell["level"];
}

/** Counts per local day. */
export function countByDay(timestamps: string[]) {
  const m = new Map<string, number>();
  for (const t of timestamps) {
    const ms = Date.parse(t);
    if (Number.isNaN(ms)) continue;
    const k = dayKey(new Date(ms));
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}

/** A GitHub-style grid: `weeks` columns of 7 days (Mon–Sun), the last column holding today. */
export function buildHeatmap(timestamps: string[], now: Date, weeks = 52): Heatmap {
  const counts = countByDay(timestamps);
  const today = addDays(now, 0);
  const start = addDays(mondayOf(today), -(weeks - 1) * 7);
  const cols: { key: string; date: Date; count: number; future: boolean }[][] = [];
  let max = 0;
  let total = 0;
  let activeDays = 0;
  for (let w = 0; w < weeks; w++) {
    const col = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(start, w * 7 + i);
      const key = dayKey(date);
      const future = date.getTime() > today.getTime();
      const count = future ? 0 : counts.get(key) ?? 0;
      if (count) {
        max = Math.max(max, count);
        total += count;
        activeDays++;
      }
      col.push({ key, date, count, future });
    }
    cols.push(col);
  }
  const grid = cols.map((c) => c.map((x) => ({ ...x, level: levelFor(x.count, max) })));
  // A month label sits over the week that holds the 1st of that month (and over the first column).
  const months: { col: number; label: string }[] = [];
  grid.forEach((col, i) => {
    const first = col.find((c) => c.date.getDate() === 1);
    if (i === 0) months.push({ col: 0, label: MON[(first ?? col[0]).date.getMonth()] });
    else if (first) months.push({ col: i, label: MON[first.date.getMonth()] });
  });
  if (months.length > 1 && months[1].col - months[0].col < 3) months.shift();
  return { weeks: grid, months, total, activeDays, max };
}

/** "3 actions on Wed 10 Dec". */
export function cellLabel(count: number, date: Date) {
  const day = `${WD[date.getDay()]} ${date.getDate()} ${MON[date.getMonth()]}`;
  return count === 0 ? `No actions on ${day}` : `${count} action${count === 1 ? "" : "s"} on ${day}`;
}

export function longDay(date: Date) {
  return `${WD[date.getDay()]} ${date.getDate()} ${MON[date.getMonth()]} ${date.getFullYear()}`;
}

/** The day to show first: today if it has activity, else the most recent active day, else today. */
export function defaultDay(map: Heatmap): string {
  const days = map.weeks.flat().filter((c) => !c.future);
  const last = [...days].reverse().find((c) => c.count > 0);
  const today = days.at(-1);
  return today && today.count > 0 ? today.key : last?.key ?? today?.key ?? "";
}

/** Human label for an action_log action name. */
export const ACTION_LABEL: Record<string, string> = {
  SendReply: "Sent reply",
  ArchiveEmail: "Archived email",
  ApprovePR: "Approved PR",
  RequestChanges: "Requested changes",
  CommentPR: "Commented on PR",
  CommentIssue: "Commented on issue",
  CloseIssue: "Closed issue",
  RSVP: "Answered invite",
  MoveEvent: "Moved event",
  SendNudge: "Sent nudge",
  Snooze: "Snoozed",
  Dismiss: "Dismissed",
  MarkDone: "Marked done",
  Reopen: "Reopened",
  ResolvedAtSource: "Resolved in the app",
  done: "Marked done",
  dismissed: "Dismissed",
  closed: "Resolved in the app",
  "gmail.send_email": "Sent email",
  "googlecalendar.create_event": "Created event",
  "github.create_issue": "Opened issue",
  "jira.create_issue": "Created Jira issue",
  "clickup.create_task": "Created ClickUp task",
};
export const actionLabel = (a: string) => ACTION_LABEL[a] ?? a.replace(/([a-z])([A-Z])/g, "$1 $2");
