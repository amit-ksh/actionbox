// Component schemas (name, description, props) shared by the client renderer and the server prompt.
// No React here: server routes import this to build the system prompt.
import { z } from "zod/v4";
import { action, markReactive } from "@openuidev/lang-core";

function reactive<T extends z.ZodType>(s: T): T {
  markReactive(s);
  return s;
}
const node = z.any();

export const CardHeader = {
  name: "CardHeader",
  description: "Card header: source app (gmail | github | googlecalendar | slack | jira | clickup), title, one-line why it needs the user, priority, due text.",
  props: z.object({
    source: z.enum(["gmail", "github", "googlecalendar", "slack", "jira", "clickup"]),
    title: z.string(),
    why: z.string(),
    priority: z.enum(["urgent", "high", "normal", "low"]).optional(),
    due: z.string().optional(),
  }),
};

export const Card = {
  name: "Card",
  description: "Root of every action card: CardHeader, a body (Section or list of components), and an ActionBar.",
  props: z.object({ header: node, body: node, actions: node }),
};

export const Section = {
  name: "Section",
  description: "Vertical stack of components with an optional mono label above.",
  props: z.object({ children: z.array(node), title: z.string().optional() }),
};

export const Row = {
  name: "Row",
  description: "Horizontal, wrapping row of components.",
  props: z.object({ children: z.array(node), gap: z.number().optional() }),
};

export const Callout = {
  name: "Callout",
  description: "Short highlighted note. tone: info | warn | plain.",
  props: z.object({ text: z.string(), tone: z.enum(["info", "warn", "plain"]).optional() }),
};

export const EmailThreadPreview = {
  name: "EmailThreadPreview",
  description: "Context well with the last messages of a thread (max 3). highlight: a phrase to mark.",
  props: z.object({
    subject: z.string(),
    messages: z.array(z.object({ from: z.string(), at: z.string(), snippet: z.string() })),
    highlight: z.string().optional(),
  }),
};

export const DraftEditor = {
  name: "DraftEditor",
  description: "Editable AI draft bound to a $variable, e.g. DraftEditor(\"draft\", $draft). label is shown above.",
  props: z.object({ name: z.string(), value: reactive(z.string()), label: z.string().optional() }),
};

export const ToneChips = {
  name: "ToneChips",
  description: "Tone pills that swap the draft text: options [{label, text}], tone bound to $tone, draft bound to $draft.",
  props: z.object({
    options: z.array(z.object({ label: z.string(), text: z.string() })),
    tone: reactive(z.string()),
    draft: reactive(z.string()),
  }),
};

export const PRSummary = {
  name: "PRSummary",
  description: "Pull request summary well: repo, number, author, diff stats and checks state (passing | failing | pending).",
  props: z.object({
    title: z.string(),
    repo: z.string(),
    number: z.number(),
    author: z.string(),
    additions: z.number(),
    deletions: z.number(),
    checks: z.string(),
    url: z.string(),
  }),
};

export const ChecksList = {
  name: "ChecksList",
  description: "CI checks: items [{name, status}] where status is passing | failing | pending.",
  props: z.object({ items: z.array(z.object({ name: z.string(), status: z.string() })) }),
};

export const FileList = {
  name: "FileList",
  description: "Changed files [{path, additions, deletions}] (max 5).",
  props: z.object({ files: z.array(z.object({ path: z.string(), additions: z.number(), deletions: z.number() })) }),
};

export const ReviewBox = {
  name: "ReviewBox",
  description: "Review or issue comment textarea bound to a $variable, e.g. ReviewBox(\"comment\", $comment, \"Review comment (optional)\").",
  props: z.object({ name: z.string(), value: reactive(z.string()), label: z.string().optional() }),
};

export const IssueCard = {
  name: "IssueCard",
  description: "GitHub issue context well: title, repo, number, labels, short body.",
  props: z.object({ title: z.string(), repo: z.string(), number: z.number(), labels: z.array(z.string()), body: z.string(), url: z.string() }),
};

export const EventCard = {
  name: "EventCard",
  description: "Calendar event well: title, ISO start and end, organizer, attendees, optional location and my RSVP status.",
  props: z.object({
    title: z.string(),
    start: z.string(),
    end: z.string(),
    organizer: z.string(),
    attendees: z.array(z.string()),
    location: z.string().optional(),
    myStatus: z.string().optional(),
  }),
};

export const ConflictTimeline = {
  name: "ConflictTimeline",
  description: "Timeline of overlapping events [{title, start, end, keep}]; keep=false marks the one to move.",
  props: z.object({ events: z.array(z.object({ title: z.string(), start: z.string(), end: z.string(), keep: z.boolean().optional() })) }),
};

export const SlotPicker = {
  name: "SlotPicker",
  description: "Free-slot buttons [{label, start, end}] (ISO). Binds the chosen start to value ($slot) and end to end ($slotEnd).",
  props: z.object({
    name: z.string(),
    slots: z.array(z.object({ label: z.string(), start: z.string(), end: z.string() })),
    value: reactive(z.string()),
    end: reactive(z.string()).optional(),
    label: z.string().optional(),
  }),
};

export const ActionButton = {
  name: "ActionButton",
  description: "Performs an Actionbox action. variant: primary | go | secondary | danger. Set confirm (a short question) for anything sent to other people. Optional count: a comma-separated $variable; {n} in confirm becomes its count (\"2 people\") and a [bracketed part] is dropped when it is empty.",
  props: z.object({
    label: z.string(),
    action: action(),
    variant: z.enum(["primary", "go", "secondary", "danger"]).optional(),
    confirm: z.string().optional(),
    count: reactive(z.string()).optional(),
  }),
};

export const ActionBar = {
  name: "ActionBar",
  description: "Action bar at the bottom of a Card: primary ActionButton, optional secondary ActionButtons, the itemId and the source URL. Snooze, Dismiss and Open are added automatically.",
  props: z.object({
    primary: node,
    secondary: z.array(node).optional(),
    itemId: z.string(),
    sourceUrl: z.string(),
    source: z.string().optional(),
  }),
};

export const AnswerScreen = {
  name: "AnswerScreen",
  description: "Root of every Ask answer: a short title, then components (MetricRow, ItemTable, MiniBarChart, CardGroup, Callout).",
  props: z.object({ title: z.string(), children: z.array(node) }),
};

export const MetricRow = {
  name: "MetricRow",
  description: "Row of big-number stat tiles [{label, value, tone?}] where tone is violet | lime | plain. Use lime at most once.",
  props: z.object({ metrics: z.array(z.object({ label: z.string(), value: z.union([z.string(), z.number()]), tone: z.enum(["violet", "lime", "plain"]).optional() })) }),
};

export const ItemTable = {
  name: "ItemTable",
  description: "List of inbox items [{itemId, source, title, sub?, priority?}] with an Open button each. Only use itemIds from the context.",
  props: z.object({
    rows: z.array(z.object({ itemId: z.string(), source: z.string(), title: z.string(), sub: z.string().optional(), priority: z.enum(["urgent", "high", "normal", "low"]).optional() })),
    title: z.string().optional(),
  }),
};

export const MiniBarChart = {
  name: "MiniBarChart",
  description: "Small horizontal bar chart [{label, value}] with an optional title.",
  props: z.object({ bars: z.array(z.object({ label: z.string(), value: z.number() })), title: z.string().optional() }),
};

export const CardGroup = {
  name: "CardGroup",
  description: "A titled group of components, e.g. a plan step with an ItemTable.",
  props: z.object({ children: z.array(node), title: z.string().optional() }),
};
