// Composer component schemas (no React). Kept out of defs.ts so the inbox card and Ask prompts
// never see them: only the compose library (library.tsx composeLibrary) registers these.
import { z } from "zod/v4";
import { markReactive } from "@openuidev/lang-core";

function reactive<T extends z.ZodType>(s: T): T {
  markReactive(s);
  return s;
}
const node = z.any();
const option = z.object({ value: z.string(), label: z.string() });

export const ComposeEmailPreview = {
  name: "ComposeEmailPreview",
  description: "Editable new email: $to and $cc (comma-separated addresses), $subject, $body. Keeps $recipients (to + cc) in sync for the send confirmation.",
  props: z.object({
    to: reactive(z.string()),
    cc: reactive(z.string()),
    subject: reactive(z.string()),
    body: reactive(z.string()),
    recipients: reactive(z.string()),
  }),
};

export const ComposeEventPreview = {
  name: "ComposeEventPreview",
  description: "Editable new calendar event: $title, $start and $end (local YYYY-MM-DDTHH:MM), $tz (IANA), $attendees (comma-separated), $location, $body (description), $meet (add a Meet link).",
  props: z.object({
    title: reactive(z.string()),
    start: reactive(z.string()),
    end: reactive(z.string()),
    timezone: reactive(z.string()),
    attendees: reactive(z.string()),
    location: reactive(z.string()),
    body: reactive(z.string()),
    meet: reactive(z.boolean()),
  }),
};

export const ComposeTaskPreview = {
  name: "ComposeTaskPreview",
  description: "Editable new issue or task (github | jira | clickup): $title, $body, $target (GitHub owner/repo, Jira project key or ClickUp list id) picked from options, $issueType (Jira type or GitHub labels), $due (ClickUp date).",
  props: z.object({
    app: z.enum(["github", "jira", "clickup"]),
    title: reactive(z.string()),
    body: reactive(z.string()),
    target: reactive(z.string()),
    targetLabel: z.string(),
    targetOptions: z.array(option),
    issueType: reactive(z.string()).optional(),
    issueTypeLabel: z.string().optional(),
    issueTypeOptions: z.array(option).optional(),
    due: reactive(z.string()).optional(),
  }),
};

export const ComposeBar = {
  name: "ComposeBar",
  description: "Action row at the bottom of a compose Card: the primary ActionButton (ConfirmCompose), secondary buttons (DiscardCompose) and a short note.",
  props: z.object({ primary: node, secondary: z.array(node).optional(), note: z.string().optional() }),
};
