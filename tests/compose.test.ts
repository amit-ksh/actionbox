import { describe, expect, it } from "vitest";
import { activeMention, fieldsToAction, filterApps, insertMention, parseMentions, spokenMentions, splitList, stripMentions } from "@/lib/compose";
import { ComposeAction, ComposeExecuteRequest } from "@/lib/schemas";
import { clickupDue, COMPOSE_SLUGS, redactCompose, resultLink, toToolCall, withSeconds } from "@/server/compose-map";
import { addMinutesLocal, findArray, keepWrittenEmails, localNow, matchOption, toDraft } from "@/server/compose";
import { composeCard } from "@/openui/compose-templates";
import { confirmText } from "@/openui/components";

describe("mentions", () => {
  it("parses @apps, resolves aliases, de-duplicates, and ignores email addresses", () => {
    expect(parseMentions("@gmail email priya@acme.com the deck")).toEqual(["gmail"]);
    expect(parseMentions("(@Calendar) then @github, and @gmail @github")).toEqual(["googlecalendar", "github", "gmail"]);
    expect(parseMentions("write to bob@github.com")).toEqual([]);
    expect(stripMentions("@gmail  email Priya")).toBe("email Priya");
  });
  it("finds the mention being typed at the caret", () => {
    expect(activeMention("hi @gm", 6)).toEqual({ start: 3, query: "gm" });
    expect(activeMention("@", 1)).toEqual({ start: 0, query: "" });
    expect(activeMention("mail a@b", 8)).toBeNull();
    expect(activeMention("@gmail done", 11)).toBeNull();
  });
  it("inserts the picked slug and moves the caret after it", () => {
    expect(insertMention("@gm email", 0, 3, "gmail")).toEqual({ text: "@gmail email", caret: 7 });
    expect(insertMention("ask @g", 4, 6, "github")).toEqual({ text: "ask @github ", caret: 12 });
  });
  it("filters the picker by slug, name and alias", () => {
    const apps = [{ toolkit: "gmail", name: "Gmail" }, { toolkit: "googlecalendar", name: "Google Calendar" }, { toolkit: "github", name: "GitHub" }];
    expect(filterApps(apps, "g").map((a) => a.toolkit)).toEqual(["gmail", "googlecalendar", "github"]);
    expect(filterApps(apps, "cal").map((a) => a.toolkit)).toEqual(["googlecalendar"]);
    expect(filterApps(apps, "zzz")).toEqual([]);
  });
  it("turns a spoken leading app into a mention", () => {
    expect(spokenMentions("At Gmail. Email Priya the deck.")).toBe("@gmail Email Priya the deck.");
    expect(spokenMentions("at google calendar, set up a call")).toBe("@googlecalendar set up a call");
    expect(spokenMentions("Meet at GitHub HQ")).toBe("Meet at GitHub HQ");
  });
  it("splits recipient lists", () => {
    expect(splitList("a@x.com, b@y.com; c@z.com\n")).toEqual(["a@x.com", "b@y.com", "c@z.com"]);
  });
});

const email = (params: Record<string, unknown>) => ComposeAction.safeParse({ type: "gmail.send_email", params: { to: ["a@x.com"], subject: "Hi", body: "Hello", ...params } });

describe("ComposeAction validation", () => {
  it("accepts a valid email and normalises addresses", () => {
    const r = email({ to: [" Priya@Acme.com "] });
    expect(r.success && r.data.type === "gmail.send_email" && r.data.params.to).toEqual(["priya@acme.com"]);
  });
  it("rejects unknown types, bad emails and too many recipients", () => {
    expect(ComposeAction.safeParse({ type: "gmail.delete_all", params: {} }).success).toBe(false);
    expect(ComposeAction.safeParse({ type: "SendReply", params: {} }).success).toBe(false);
    expect(email({ to: ["not-an-email"] }).success).toBe(false);
    expect(email({ to: [] }).success).toBe(false);
    expect(email({ to: Array.from({ length: 11 }, (_, i) => `p${i}@x.com`) }).success).toBe(false);
    expect(email({ to: Array.from({ length: 6 }, (_, i) => `p${i}@x.com`), cc: Array.from({ length: 5 }, (_, i) => `c${i}@x.com`) }).success).toBe(false);
    expect(email({ subject: "x".repeat(201) }).success).toBe(false);
    expect(email({ body: "x".repeat(5001) }).success).toBe(false);
  });
  it("checks event times, time zone and guests", () => {
    const ev = (p: Record<string, unknown>) => ComposeAction.safeParse({ type: "googlecalendar.create_event", params: { title: "Sync", start: "2026-12-12T10:00", end: "2026-12-12T10:30", timezone: "Asia/Kolkata", ...p } });
    expect(ev({}).success).toBe(true);
    expect(ev({ start: "2026-12-12T10:00:00+05:30", end: "2026-12-12T11:00:00+05:30" }).success).toBe(true);
    expect(ev({ end: "2026-12-12T09:00" }).success).toBe(false);
    expect(ev({ timezone: "Mars/Olympus" }).success).toBe(false);
    expect(ev({ start: "tomorrow" }).success).toBe(false);
    expect(ev({ attendees: ["x"] }).success).toBe(false);
  });
  it("checks GitHub, Jira and ClickUp ids", () => {
    expect(ComposeAction.safeParse({ type: "github.create_issue", params: { owner: "acme", repo: "api", title: "Bug" } }).success).toBe(true);
    expect(ComposeAction.safeParse({ type: "github.create_issue", params: { owner: "ac me", repo: "api", title: "Bug" } }).success).toBe(false);
    expect(ComposeAction.safeParse({ type: "jira.create_issue", params: { project_key: "KAN", summary: "S", issue_type: "Task" } }).success).toBe(true);
    expect(ComposeAction.safeParse({ type: "jira.create_issue", params: { project_key: "kan; drop", summary: "S", issue_type: "Task" } }).success).toBe(false);
    expect(ComposeAction.safeParse({ type: "clickup.create_task", params: { list_id: "901", name: "Draft", due_date: "2026-12-19" } }).success).toBe(true);
    expect(ComposeAction.safeParse({ type: "clickup.create_task", params: { list_id: "", name: "Draft" } }).success).toBe(false);
  });
  it("execute requests must be confirmed", () => {
    const action = { type: "jira.create_issue", params: { project_key: "KAN", summary: "S", issue_type: "Task" } };
    expect(ComposeExecuteRequest.safeParse({ action, confirmed: true, idempotencyKey: "12345678" }).success).toBe(true);
    expect(ComposeExecuteRequest.safeParse({ action, confirmed: false, idempotencyKey: "12345678" }).success).toBe(false);
  });
  it("builds actions from the card's string fields", () => {
    const r = fieldsToAction({ kind: "gmail.send_email", to: "a@x.com, b@y.com", cc: "", subject: "Deck", body: "Hi" });
    expect(r.success && r.data).toEqual({ type: "gmail.send_email", params: { to: ["a@x.com", "b@y.com"], subject: "Deck", body: "Hi" } });
    const gh = fieldsToAction({ kind: "github.create_issue", target: "acme/api", title: "T", issueType: "bug, ui" });
    expect(gh.success && gh.data).toEqual({ type: "github.create_issue", params: { owner: "acme", repo: "api", title: "T", labels: ["bug", "ui"] } });
    expect(fieldsToAction({ kind: "rm.rf", title: "x" }).success).toBe(false);
  });
});

describe("slug mapping", () => {
  it("maps each type to its fixed slug and known argument names", () => {
    expect(COMPOSE_SLUGS).toEqual({
      "gmail.send_email": "GMAIL_SEND_EMAIL",
      "googlecalendar.create_event": "GOOGLECALENDAR_CREATE_EVENT",
      "github.create_issue": "GITHUB_CREATE_AN_ISSUE",
      "jira.create_issue": "JIRA_CREATE_ISSUE",
      "clickup.create_task": "CLICKUP_CREATE_TASK",
    });
    expect(toToolCall({ type: "gmail.send_email", params: { to: ["a@x.com", "b@y.com"], cc: ["c@z.com"], subject: "S", body: "B" } })).toEqual({
      slug: "GMAIL_SEND_EMAIL",
      args: { recipient_email: "a@x.com", extra_recipients: ["b@y.com"], cc: ["c@z.com"], subject: "S", body: "B", is_html: false, user_id: "me" },
    });
    const ev = toToolCall({ type: "googlecalendar.create_event", params: { title: "Sync", start: "2026-12-12T10:00", end: "2026-12-12T10:30", timezone: "Asia/Kolkata", attendees: ["s@x.com"], add_meet: true } });
    expect(ev.slug).toBe("GOOGLECALENDAR_CREATE_EVENT");
    expect(ev.args).toMatchObject({ summary: "Sync", start_datetime: "2026-12-12T10:00:00", end_datetime: "2026-12-12T10:30:00", timezone: "Asia/Kolkata", attendees: ["s@x.com"], create_meeting_room: true, send_updates: "all", calendar_id: "primary" });
    expect(toToolCall({ type: "github.create_issue", params: { owner: "acme", repo: "api", title: "T" } })).toEqual({ slug: "GITHUB_CREATE_AN_ISSUE", args: { owner: "acme", repo: "api", title: "T" } });
    expect(toToolCall({ type: "jira.create_issue", params: { project_key: "KAN", summary: "S", issue_type: "Bug", description: "D" } }).args).toEqual({ project_key: "KAN", summary: "S", issue_type: "Bug", description: "D" });
    expect(toToolCall({ type: "clickup.create_task", params: { list_id: "901", name: "N", due_date: "2026-12-19" } }).args).toEqual({ list_id: "901", name: "N", due_date: Date.parse("2026-12-19T12:00:00Z"), due_date_time: false });
  });
  it("helpers: seconds, ClickUp due dates, links", () => {
    expect(withSeconds("2026-12-12T10:00")).toBe("2026-12-12T10:00:00");
    expect(withSeconds("2026-12-12T10:00:00+05:30")).toBe("2026-12-12T10:00:00+05:30");
    expect(clickupDue("nope")).toBeNull();
    const gh = { type: "github.create_issue" as const, params: { owner: "acme", repo: "api", title: "T" } };
    expect(resultLink(gh, { data: { html_url: "https://github.com/acme/api/issues/9" } })).toBe("https://github.com/acme/api/issues/9");
    expect(resultLink(gh, { data: { html_url: "javascript:alert(1)" } })).toBe("https://github.com/acme/api/issues");
    const jira = { type: "jira.create_issue" as const, params: { project_key: "KAN", summary: "S", issue_type: "Task" } };
    expect(resultLink(jira, { key: "KAN-7", self: "https://acme.atlassian.net/rest/api/3/issue/10007" })).toBe("https://acme.atlassian.net/browse/KAN-7");
  });
  it("redacts logs: no bodies, recipients counted", () => {
    const r = redactCompose({ type: "gmail.send_email", params: { to: ["a@x.com", "b@y.com"], subject: "Deck", body: "secret body" } });
    expect(r).toEqual({ app: "gmail", title: "Deck", recipients: 2, cc: 0, bodyChars: 11 });
    expect(JSON.stringify(r)).not.toContain("a@x.com");
  });
});

describe("proposal mapping", () => {
  it("keeps only addresses the user wrote", () => {
    expect(keepWrittenEmails(["priya@acme.com", "made.up@acme.com"], "email Priya@acme.com the deck")).toEqual(["priya@acme.com"]);
  });
  it("builds a draft with default times in the user's zone", () => {
    const d = toDraft({ action: "googlecalendar.create_event", title: "Sync", start: "2026-12-12T10:00" }, "x", "Asia/Kolkata", { iso: "2026-12-11T09:05" });
    expect(d).toMatchObject({ kind: "googlecalendar.create_event", start: "2026-12-12T10:00", end: "2026-12-12T10:30", timezone: "Asia/Kolkata" });
    expect(addMinutesLocal("2026-12-31T23:45", 30)).toBe("2027-01-01T00:15");
    expect(localNow("Asia/Kolkata", new Date("2026-12-11T03:35:00Z")).iso).toBe("2026-12-11T09:05");
  });
  it("matches named choices and finds arrays in tool responses", () => {
    const opts = [{ value: "KAN", label: "Kanban board (KAN)" }, { value: "WEB", label: "Website (WEB)" }];
    expect(matchOption(opts, "kan")).toBe("KAN");
    expect(matchOption(opts, "website")).toBe("WEB");
    expect(matchOption(opts, "")).toBe("");
    expect(findArray({ data: { values: [{ key: "KAN", name: "K" }] } }, (o) => typeof o.key === "string")).toEqual([{ key: "KAN", name: "K" }]);
  });
  it("renders every kind as OpenUI Lang with ConfirmCompose and Discard", () => {
    const lang = composeCard({ kind: "gmail.send_email", to: ["a@x.com"], cc: [], subject: "Deck", body: "Hi" });
    expect(lang).toContain("root = Card(header, main, bar)");
    expect(lang).toContain('@ConfirmCompose("gmail.send_email", $to, $cc, $subject, $message');
    expect(lang).toContain('"Send to {n}?", $recipients)');
    expect(lang).toContain("@DiscardCompose()");
    const task = composeCard({ kind: "clickup.create_task", target: "", title: "T", body: "", due: "" }, { targets: [{ value: "901", label: "L" }] });
    expect(task).toContain('ComposeTaskPreview("clickup", $title, $details, $target, "List", [{value: "901", label: "L"}], null, null, null, $due)');
  });
  it("confirm text counts people and drops empty parts", () => {
    expect(confirmText("Send to {n}?", 2)).toBe("Send to 2 people?");
    expect(confirmText("Send to {n}?", 1)).toBe("Send to 1 person?");
    expect(confirmText("Create this event[ and invite {n}]?", 0)).toBe("Create this event?");
  });
});
