import { describe, expect, it, vi } from "vitest";

// The model must never see invites or bulk mail: fail loudly if classify() calls it.
const { generateText } = vi.hoisted(() => ({
  generateText: vi.fn(async () => {
    throw new Error("model must not be called");
  }),
}));
vi.mock("ai", async (orig) => ({ ...(await orig<typeof import("ai")>()), generateText }));
vi.mock("@/server/llm", async (orig) => ({ ...(await orig<typeof import("@/server/llm")>()), fastModel: () => ({ model: {}, provider: "openui" }) }));
vi.mock("@/server/db", () => ({ db: async () => { throw new Error("no db in unit tests"); } }));

import { eventIdFromText, gmailToEvent, isBulk, parseWhen, stripAddresses } from "@/server/gmail-parse";
import { classify } from "@/server/classify";
import { templateCard } from "@/openui/templates";
import type { FeedItem } from "@/lib/schemas";

// Fixtures: invented people and ids, shaped like GMAIL_FETCH_EMAILS messages.
const eid = Buffer.from("abc123def456ghi789jkl0mnop guest@example.com").toString("base64url");
const inviteMsg = {
  threadId: "t-invite", messageId: "m-invite", messageTimestamp: "2026-12-10T11:29:45Z",
  sender: "Jane Organizer <jane@example.org>",
  subject: "Invitation: Project kickoff @ Fri 11 Dec 2026 5pm - 6pm (IST) (guest@example.com)",
  labelIds: ["UNREAD", "IMPORTANT", "CATEGORY_PERSONAL", "INBOX"],
  messageText: `Project kickoff\nFriday 11 Dec 2026 ⋅ 5pm – 6pm\nReply for guest@example.com\nhttps://calendar.google.com/calendar/event?action=RESPOND&eid=${eid}&rst=1`,
  attachmentList: [{ mimeType: "text/calendar", filename: "invite.ics" }, { mimeType: "application/ics", filename: "invite.ics" }],
};
const previewOnlyInvite = { // include_payload:false: no text, no attachments, only the subject and a preview
  threadId: "t-invite2", messageId: "m-invite2", messageTimestamp: "2026-12-10T09:00:00Z",
  sender: "Jane Organizer <jane@example.org>", subject: "Invitation: Weekly sync @ Mon 14 Dec 2026 10:30am - 11am (GMT)",
  labelIds: ["INBOX"], messageText: "", preview: { subject: "", body: "You have been invited to the following event." },
};
const newsletter = {
  threadId: "t-news", messageId: "m-news", messageTimestamp: "2026-12-10T08:00:03Z",
  sender: "Pins <recommendations@discover.example-pins.com>", subject: "Someone, it's your moment",
  labelIds: ["CATEGORY_PROMOTIONS", "UNREAD", "INBOX"], messageText: "Ideas picked for you. Unsubscribe from these emails.",
};
const securityAlert = {
  threadId: "t-sec", messageId: "m-sec", messageTimestamp: "2026-12-10T11:24:31Z",
  sender: "Google <no-reply@accounts.google.com>", subject: "Security alert",
  labelIds: ["UNREAD", "CATEGORY_UPDATES", "INBOX"], messageText: "A new sign-in on Windows. You received this email to let you know about important changes.",
};
const personal = {
  threadId: "t-ask", messageId: "m-ask", messageTimestamp: "2026-12-10T10:00:00Z",
  sender: "Sam Colleague <sam@example.org>", subject: "Can you review the Q4 deck?",
  labelIds: ["UNREAD", "INBOX"], messageText: "Could you look at the deck before Friday?",
};

describe("Gmail invitation emails", () => {
  it("maps an invite email to a meeting_invite event with times and the event id", () => {
    const e = gmailToEvent(inviteMsg, "guest@example.com")!;
    expect(e.hint).toBe("meeting_invite");
    expect(e.title).toBe("Invite: Project kickoff");
    expect(e.title + JSON.stringify(e.meta)).not.toContain("guest@example.com");
    expect(e.meta.inviteEventId).toBe("abc123def456ghi789jkl0mnop");
    expect(e.meta.eventId).toBeUndefined(); // set only once the adapter finds it on the calendar
    expect(e.meta.start).toBe("2026-12-11T11:30:00.000Z");
    expect(e.meta.end).toBe("2026-12-11T12:30:00.000Z");
    expect(e.meta.organizer).toBe("Jane Organizer");
  });

  it("recognises an invite from the subject alone when the payload is missing", () => {
    const e = gmailToEvent(previewOnlyInvite, "")!;
    expect(e.hint).toBe("meeting_invite");
    expect(e.meta.start).toBe("2026-12-14T10:30:00.000Z");
  });

  it("classifies invites as meeting_invite without calling the model", async () => {
    generateText.mockClear();
    const events = [gmailToEvent(inviteMsg, "")!, gmailToEvent(previewOnlyInvite, "")!];
    const { results } = await classify(events);
    expect(generateText).not.toHaveBeenCalled();
    for (const r of results) {
      expect(r.isAction).toBe(true);
      expect(r.type).toBe("meeting_invite");
    }
    expect(results[0].dueAt).toBe("2026-12-11T11:30:00.000Z");
  });

  it("renders an invite without eventId with no RSVP buttons", () => {
    const e = gmailToEvent(inviteMsg, "")!;
    const item = { id: "00000000-0000-4000-8000-000000000001", source: "gmail", type: "meeting_invite", title: e.title, summary: "", why: "", priority: "normal", dueAt: null, url: e.url, meta: e.meta, status: "open", snoozedUntil: null, resolvedAt: null, createdAt: "", version: 1 } as FeedItem;
    expect(templateCard(item)).not.toContain("@RSVP");
    expect(templateCard({ ...item, meta: { ...item.meta, eventId: "abc123def456ghi789jkl0mnop" } })).toContain("@RSVP");
  });

  it("parses times and ids defensively", () => {
    expect(parseWhen("Fri 11 Dec 2026 5 - 6pm (IST)")?.start).toBe("2026-12-11T11:30:00.000Z");
    expect(parseWhen("sometime soon")).toBeUndefined();
    // Real subject shape: start without a year, end on the next day (Google drops the current year).
    const ref = new Date("2026-12-11T20:10:04Z");
    expect(parseWhen("Tue 29 Dec 11:30pm - Wed 30 Dec 2026 1am (IST)", ref)).toEqual({
      start: "2026-12-29T18:00:00.000Z",
      end: "2026-12-29T19:30:00.000Z",
    });
    expect(parseWhen("Mon 14 Dec 3pm - 4pm (IST)", ref)?.start).toBe("2026-12-14T09:30:00.000Z");
    expect(parseWhen("Fri 8 Jan 10am - 11am (PST)", ref)?.start).toBe("2027-01-08T18:00:00.000Z");
    expect(parseWhen("Thu 31 Dec 10pm - Fri 1 Jan 2027 1am (IST)", ref)).toEqual({
      start: "2026-12-31T16:30:00.000Z",
      end: "2026-12-31T19:30:00.000Z",
    });
    expect(parseWhen("Fri 11 Dec 2026 5pm - 6pm (IST)")?.end).toBe("2026-12-11T12:30:00.000Z");
    expect(parseWhen("Fri 11 Dec 2026 11pm - 1am (IST)")?.end).toBe("2026-12-11T19:30:00.000Z");
    expect(eventIdFromText("no link here")).toBeUndefined();
    expect(stripAddresses("Invitation: X @ Fri (a@b.com)")).toBe("Invitation: X @ Fri");
  });
});

describe("Gmail bulk mail is dropped", () => {
  it("flags promotions, no-reply senders and unsubscribe footers", () => {
    expect(isBulk("x <recommendations@discover.example-pins.com>", ["CATEGORY_PROMOTIONS"], "")).toBe(true);
    expect(isBulk("Google <no-reply@accounts.google.com>", [], "")).toBe(true);
    expect(isBulk("News <hello@example.com>", [], "Click here to unsubscribe")).toBe(true);
    expect(isBulk("Sam <sam@example.org>", ["INBOX"], "Could you look at this?")).toBe(false);
  });

  it("drops newsletters and security alerts without the model, keeps a real request", async () => {
    generateText.mockClear();
    const events = [newsletter, securityAlert].map((m) => gmailToEvent(m, "")!);
    const { results } = await classify(events);
    expect(generateText).not.toHaveBeenCalled();
    expect(results.map((r) => r.isAction)).toEqual([false, false]);

    // A person's email does go to the model; when it fails, the heuristic keeps it (no silent drop).
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const { results: r2 } = await classify([gmailToEvent(personal, "")!]);
    expect(generateText).toHaveBeenCalledTimes(1);
    expect(err).toHaveBeenCalledWith(expect.stringContaining("classify: model failed"));
    expect(r2[0]).toMatchObject({ isAction: true, type: "reply_needed" });
    err.mockRestore();
  });

  it("skips threads whose last message is the user's", () => {
    expect(gmailToEvent({ ...personal, sender: "Me <me@example.com>" }, "me@example.com")).toBeNull();
  });
});
