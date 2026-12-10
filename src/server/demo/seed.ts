import type { FeedItem } from "@/lib/schemas";

// The 7 items from design/canvas/project/Dashboard.dc.html. No Composio or LLM calls.
const H = 3600_000;
export const DEMO_IDS = {
  review: "00000000-0000-4000-8000-000000000001",
  contract: "00000000-0000-4000-8000-000000000002",
  conflict: "00000000-0000-4000-8000-000000000003",
  invite: "00000000-0000-4000-8000-000000000004",
  issue: "00000000-0000-4000-8000-000000000005",
  followup: "00000000-0000-4000-8000-000000000006",
  intro: "00000000-0000-4000-8000-000000000007",
};

function at(ms: number) {
  return new Date(Date.now() + ms).toISOString();
}
function todayAt(h: number, m = 0, addDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + addDays);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

export function demoItems(): FeedItem[] {
  const base = { status: "open" as const, snoozedUntil: null, resolvedAt: null, version: 1 };
  return [
    {
      ...base,
      id: DEMO_IDS.review,
      source: "github",
      type: "review_requested",
      title: "Review: refactor auth middleware",
      summary: "acme/api #412 · requested by Maya · 2h",
      why: "Maya requested your review. It blocks release 1.4 on Friday.",
      priority: "urgent",
      dueAt: null,
      createdAt: at(-2 * H),
      url: "https://github.com/acme/api/pull/412",
      meta: {
        owner: "acme", repo: "api", number: 412, author: "maya", additions: 412, deletions: 90,
        checks: [{ name: "test", status: "passing" }, { name: "lint", status: "passing" }, { name: "typecheck", status: "passing" }],
        files: [{ path: "src/auth/middleware.ts", additions: 210, deletions: 60 }, { path: "src/auth/session.ts", additions: 142, deletions: 22 }, { path: "test/auth.spec.ts", additions: 60, deletions: 8 }],
        draft: "Clean split. Ship it once the session test is green.",
      },
    },
    {
      ...base,
      id: DEMO_IDS.contract,
      source: "gmail",
      type: "reply_needed",
      title: "Re: Contract terms",
      summary: "Alex Kim · waiting on your sign-off",
      why: "Alex is waiting on your sign-off for clause 4.2 before Friday.",
      priority: "high",
      dueAt: todayAt(17, 0, 2),
      createdAt: at(-5 * H),
      url: "https://mail.google.com/mail/u/0/#inbox/demo-thread-2",
      meta: {
        threadId: "demo-thread-2", messageId: "demo-msg-2", from: "Alex Kim", fromEmail: "alex@example.com", subject: "Re: Contract terms",
        messages: [{ from: "Alex Kim", at: "09:12", snippet: "Can you confirm clause 4.2 works for your team? Legal wants it locked by Friday." }],
        drafts: {
          concise: "Hi, confirmed: that works for us. Thanks.",
          friendly: "Hi! Thanks for checking. That works great for us, and happy to keep moving.",
          decline: "Thanks for asking. We can't commit to this yet, so let me come back to you next week.",
        },
      },
    },
    {
      ...base,
      id: DEMO_IDS.conflict,
      source: "googlecalendar",
      type: "calendar_conflict",
      title: "Conflict at 3:00 PM",
      summary: "Design review overlaps 1:1 with Sam",
      why: "Two accepted events overlap by 30 minutes. Sam is free later today.",
      priority: "high",
      dueAt: todayAt(15),
      createdAt: at(-1 * H),
      url: "https://calendar.google.com/calendar/r/day",
      meta: {
        eventId: "demo-evt-sam", otherEventId: "demo-evt-design",
        events: [
          { title: "Design review", start: todayAt(15), end: todayAt(16), keep: true },
          { title: "1:1 Sam", start: todayAt(15, 30), end: todayAt(16), keep: false },
        ],
        slots: [
          { label: "4:00 PM", start: todayAt(16), end: todayAt(16, 30) },
          { label: "4:30 PM", start: todayAt(16, 30), end: todayAt(17) },
          { label: "5:30 PM", start: todayAt(17, 30), end: todayAt(18) },
        ],
      },
    },
    {
      ...base,
      id: DEMO_IDS.invite,
      source: "googlecalendar",
      type: "meeting_invite",
      title: "Invite: Q1 planning kickoff",
      summary: "Priya · Thu 2:00–3:30 PM · 9 guests",
      why: "Priya invited you. You haven't answered, and it overlaps focus time.",
      priority: "normal",
      dueAt: todayAt(14, 0, 1),
      createdAt: at(-20 * H),
      url: "https://calendar.google.com/calendar/r/week",
      meta: {
        eventId: "demo-evt-q1", organizer: "Priya Shah", start: todayAt(14, 0, 1), end: todayAt(15, 30, 1),
        attendees: ["Priya Shah", "Maya Ortiz", "Dev Patel", "Sam Lee", "+5 more"], location: "Room 4B / Meet", myStatus: "needsAction",
      },
    },
    {
      ...base,
      id: DEMO_IDS.issue,
      source: "github",
      type: "issue_assigned",
      title: "Assigned: login fails on Safari 17",
      summary: "acme/web #88 · bug · safari",
      why: "Dev assigned this to you. Three users reported it this morning.",
      priority: "normal",
      dueAt: null,
      createdAt: at(-5 * H),
      url: "https://github.com/acme/web/issues/88",
      meta: {
        owner: "acme", repo: "web", number: 88, labels: ["bug", "safari"],
        body: "Login button does nothing on Safari 17. Console shows a blocked third-party cookie.",
        draft: "Repro'd. It's the SameSite change. I'll pair with Dev tomorrow.",
      },
    },
    {
      ...base,
      id: DEMO_IDS.followup,
      source: "gmail",
      type: "follow_up",
      title: "Follow up: vendor quote from Priya",
      summary: "You asked 4 days ago · no reply",
      why: "You're waiting on Priya for the vendor quote. A nudge usually works.",
      priority: "normal",
      dueAt: todayAt(12, 0, 4),
      createdAt: at(-96 * H),
      url: "https://mail.google.com/mail/u/0/#sent/demo-thread-6",
      meta: {
        threadId: "demo-thread-6", messageId: "demo-msg-6", from: "You → Priya", subject: "Vendor quote",
        messages: [{ from: "You → Priya", at: "Mon", snippet: "Could you send over the updated vendor quote when you get a chance?" }],
        draft: "Hi Priya, a quick nudge on the vendor quote. Could you send it by Thursday? Thanks!",
      },
    },
    {
      ...base,
      id: DEMO_IDS.intro,
      source: "gmail",
      type: "reply_needed",
      title: "Intro: Sam ↔ Dana",
      summary: "Sam Lee · would love a quick intro",
      why: "Sam asked for an intro to Dana. Low effort, and they're waiting.",
      priority: "low",
      dueAt: todayAt(10, 0, 5),
      createdAt: at(-30 * H),
      url: "https://mail.google.com/mail/u/0/#inbox/demo-thread-7",
      meta: {
        threadId: "demo-thread-7", messageId: "demo-msg-7", from: "Sam Lee", subject: "Intro: Sam ↔ Dana",
        messages: [{ from: "Sam Lee", at: "Tue", snippet: "Would you mind introducing me to Dana? I think we could help their team." }],
        primaryLabel: "Send intro",
        drafts: {
          concise: "Dana, meet Sam. Sam's team builds onboarding tools and has ideas for yours. I'll let you two take it from here.",
          friendly: "Hi Dana! I'd love to introduce Sam, who leads onboarding at Acme. I think you two would get a lot out of a quick chat.",
          decline: "Hi Sam, Dana's swamped this quarter, so I'd rather not make the intro right now. Let's revisit in January.",
        },
      },
    },
  ];
}

export const DEMO_STATS_BASE = { snoozed: 3, burned: 38, burnedWeek: 47, minutesToday: 26 };
