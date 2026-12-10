import type { FeedItem } from "./schemas";

export type Bucket = "NOW" | "TODAY" | "THIS WEEK" | "LATER";
export const BUCKETS: Bucket[] = ["NOW", "TODAY", "THIS WEEK", "LATER"];

const DAY = 86_400_000;

/** Now = urgent, or due within 24 h. Then today, this week, later (FR-4). */
export function bucketOf(item: FeedItem, now = Date.now()): Bucket {
  const due = item.dueAt ? Date.parse(item.dueAt) : null;
  if (item.priority === "urgent") return "NOW";
  if (due != null && (due - now <= 6 * 3600_000 || (item.priority === "high" && due - now <= 3 * DAY))) return "NOW";
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  if (due != null && due <= endOfToday.getTime() + DAY) return "TODAY";
  if (due == null && item.priority === "high") return "TODAY";
  if (due == null && now - Date.parse(item.createdAt) < DAY) return "TODAY";
  if (due != null && due - now <= 7 * DAY) return "THIS WEEK";
  if (due == null && now - Date.parse(item.createdAt) < 7 * DAY) return "THIS WEEK";
  return "LATER";
}

const PRI: Record<string, number> = { urgent: 0, high: 1, normal: 2, low: 3 };
export function sortItems(items: FeedItem[]) {
  return [...items].sort((a, b) => {
    const ba = BUCKETS.indexOf(bucketOf(a));
    const bb = BUCKETS.indexOf(bucketOf(b));
    if (ba !== bb) return ba - bb;
    if (PRI[a.priority] !== PRI[b.priority]) return PRI[a.priority] - PRI[b.priority];
    return (a.dueAt ? Date.parse(a.dueAt) : Infinity) - (b.dueAt ? Date.parse(b.dueAt) : Infinity);
  });
}

export function ago(iso: string, now = Date.now()) {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < DAY / 1000) return `${Math.round(s / 3600)}h ago`;
  const d = Math.round(s / 86400);
  return d === 1 ? "1 day" : `${d} days`;
}

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function clock(iso: string) {
  const d = new Date(iso);
  const h = d.getHours();
  const m = d.getMinutes();
  const hh = ((h + 11) % 12) + 1;
  return `${hh}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
}

export function dueLabel(item: FeedItem, now = Date.now()) {
  if (!item.dueAt) return ago(item.createdAt, now);
  const d = new Date(item.dueAt);
  const today = new Date(now);
  const sameDay = d.toDateString() === today.toDateString();
  const tomorrow = new Date(now + DAY).toDateString() === d.toDateString();
  if (item.source === "googlecalendar") {
    if (sameDay) return `today ${clock(item.dueAt)}`;
    return `${WD[d.getDay()]} ${clock(item.dueAt)}`;
  }
  if (sameDay) return `due ${clock(item.dueAt)}`;
  if (tomorrow) return "due tomorrow";
  if (d.getTime() - now < 7 * DAY) return `due ${WD[d.getDay()]}`;
  return `due ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}

export const SOURCE_NAME: Record<string, string> = { gmail: "Gmail", github: "GitHub", googlecalendar: "Calendar" };

/** Primary and secondary action labels for the design's action bar. */
export function actionLabels(item: FeedItem): { primary: string; secondary: string } {
  switch (item.type) {
    case "review_requested":
      return { primary: "Approve", secondary: "Request changes" };
    case "reply_needed":
      return { primary: (item.meta.primaryLabel as string) ?? "Send reply", secondary: "Archive" };
    case "follow_up":
      return { primary: "Send nudge", secondary: "Mark done" };
    case "calendar_conflict":
      return { primary: "Move event", secondary: "Decline one" };
    case "meeting_invite":
      return { primary: "Accept", secondary: "Decline" };
    case "issue_assigned":
      return { primary: "Comment", secondary: "Close issue" };
  }
}

/** Minutes a resolved item saves, for the stat tile. */
export const MINUTES_SAVED: Record<string, number> = {
  review_requested: 6, reply_needed: 4, follow_up: 3, calendar_conflict: 5, meeting_invite: 2, issue_assigned: 4,
};

export function snoozePresets(now = new Date()) {
  const inHour = new Date(now.getTime() + 3600_000);
  const sixPm = new Date(now);
  sixPm.setHours(18, 0, 0, 0);
  if (sixPm <= now) sixPm.setDate(sixPm.getDate() + 1);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(9, 0, 0, 0);
  const monday = new Date(now);
  monday.setDate(monday.getDate() + ((8 - monday.getDay()) % 7 || 7));
  monday.setHours(9, 0, 0, 0);
  return [
    { label: "1 hour", until: inHour.toISOString() },
    { label: "6 pm", until: sixPm.toISOString() },
    { label: "Tomorrow 9 am", until: tomorrow.toISOString() },
    { label: "Next Monday", until: monday.toISOString() },
  ];
}
