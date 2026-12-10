import { lit } from "./templates";
import type { ComposeRunType } from "@/lib/schemas";

// Deterministic OpenUI Lang for a composer proposal: one editable preview per action type, an
// ActionButton that fires @ConfirmCompose with the card's current $values, and Discard.
// The server builds this from the Zod-validated proposal, so the model never writes Lang or picks an action.

export type Option = { value: string; label: string };

export type ComposeDraft =
  | { kind: "gmail.send_email"; to: string[]; cc: string[]; subject: string; body: string }
  | { kind: "googlecalendar.create_event"; title: string; start: string; end: string; timezone: string; attendees: string[]; location: string; description: string; addMeet: boolean }
  | { kind: "github.create_issue"; target: string; title: string; body: string; labels: string[] }
  | { kind: "jira.create_issue"; target: string; title: string; body: string; issueType: string }
  | { kind: "clickup.create_task"; target: string; title: string; body: string; due: string };

export type ComposeChoices = { targets?: Option[]; issueTypes?: Option[]; note?: string };

/** ConfirmCompose's positional params (CARD_FIELDS order) with the given $vars, null elsewhere. */
function confirm(kind: ComposeRunType, vars: Partial<Record<"to" | "cc" | "subject" | "body" | "title" | "start" | "end" | "attendees" | "location" | "timezone" | "meet" | "target" | "issueType" | "due", string>>) {
  const order = ["to", "cc", "subject", "body", "title", "start", "end", "attendees", "location", "timezone", "meet", "target", "issueType", "due"] as const;
  return `@ConfirmCompose(${[lit(kind), ...order.map((k) => vars[k] ?? "null")].join(", ")})`;
}

const HEADER_WHY = "Check every field. Nothing happens until you confirm.";
const join = (xs: string[]) => xs.join(", ");

export function composeCard(d: ComposeDraft, choices: ComposeChoices = {}): string {
  const note = choices.note ? `warn = Callout(${lit(choices.note)}, "warn")` : "";
  const main = (preview: string) => `main = Section([${choices.note ? "warn, " : ""}${preview}])`;
  const discard = `discard = ActionButton("Discard", @DiscardCompose(), "secondary")`;
  switch (d.kind) {
    case "gmail.send_email":
      return [
        "root = Card(header, main, bar)",
        `header = CardHeader("gmail", ${lit(d.subject ? `Email: ${d.subject}` : "New email")}, ${lit(HEADER_WHY)})`,
        main("email"),
        note,
        `$to = ${lit(join(d.to))}`,
        `$cc = ${lit(join(d.cc))}`,
        `$subject = ${lit(d.subject)}`,
        `$message = ${lit(d.body)}`,
        `$recipients = ${lit(join([...d.to, ...d.cc]))}`,
        "email = ComposeEmailPreview($to, $cc, $subject, $message, $recipients)",
        `send = ActionButton("Send email", ${confirm(d.kind, { to: "$to", cc: "$cc", subject: "$subject", body: "$message" })}, "primary", "Send to {n}?", $recipients)`,
        discard,
        `bar = ComposeBar(send, [discard], "Sent from your Gmail")`,
      ].filter(Boolean).join("\n");
    case "googlecalendar.create_event":
      return [
        "root = Card(header, main, bar)",
        `header = CardHeader("googlecalendar", ${lit(d.title || "New event")}, ${lit(HEADER_WHY)})`,
        main("event"),
        note,
        `$title = ${lit(d.title)}`,
        `$start = ${lit(d.start)}`,
        `$end = ${lit(d.end)}`,
        `$tz = ${lit(d.timezone)}`,
        `$attendees = ${lit(join(d.attendees))}`,
        `$location = ${lit(d.location)}`,
        `$details = ${lit(d.description)}`,
        `$meet = ${d.addMeet ? "true" : "false"}`,
        "event = ComposeEventPreview($title, $start, $end, $tz, $attendees, $location, $details, $meet)",
        `create = ActionButton("Create event", ${confirm(d.kind, { body: "$details", title: "$title", start: "$start", end: "$end", attendees: "$attendees", location: "$location", timezone: "$tz", meet: "$meet" })}, "primary", "Create this event[ and invite {n}]?", $attendees)`,
        discard,
        `bar = ComposeBar(create, [discard], "Added to your primary calendar")`,
      ].filter(Boolean).join("\n");
    case "github.create_issue":
    case "jira.create_issue":
    case "clickup.create_task": {
      const app = d.kind.split(".")[0] as "github" | "jira" | "clickup";
      const targets = choices.targets ?? [];
      const targetLabel = app === "github" ? "Repository" : app === "jira" ? "Project" : "List";
      const title = app === "clickup" ? "New ClickUp task" : app === "jira" ? "New Jira issue" : "New GitHub issue";
      const args = [lit(app), "$title", "$details", "$target", lit(targetLabel), lit(targets)];
      const vars: string[] = [`$title = ${lit(d.title)}`, `$details = ${lit(d.body)}`, `$target = ${lit(d.target)}`];
      const fields: Parameters<typeof confirm>[1] = { title: "$title", body: "$details", target: "$target" };
      if (d.kind === "jira.create_issue") {
        vars.push(`$issueType = ${lit(d.issueType)}`);
        args.push("$issueType", lit("Issue type"), lit(choices.issueTypes ?? []));
        fields.issueType = "$issueType";
      } else if (d.kind === "github.create_issue") {
        vars.push(`$issueType = ${lit(join(d.labels))}`);
        args.push("$issueType", lit("Labels"));
        fields.issueType = "$issueType";
      } else {
        vars.push(`$due = ${lit(d.due)}`);
        args.push("null", "null", "null", "$due");
        fields.due = "$due";
      }
      const verb = app === "clickup" ? "Create task" : "Create issue";
      return [
        "root = Card(header, main, bar)",
        `header = CardHeader(${lit(app)}, ${lit(d.title || title)}, ${lit(HEADER_WHY)})`,
        main("task"),
        note,
        ...vars,
        `task = ComposeTaskPreview(${args.join(", ")})`,
        `create = ActionButton(${lit(verb)}, ${confirm(d.kind, fields)}, "primary", ${lit(app === "clickup" ? "Create this task?" : "Create this issue?")})`,
        discard,
        `bar = ComposeBar(create, [discard])`,
      ].filter(Boolean).join("\n");
    }
  }
}
