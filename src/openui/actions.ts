import { defineAction } from "@openuidev/lang-core";
import { z } from "zod/v4";

// Mirrors the server CardAction union (src/lib/schemas.ts). The server re-validates every event.
const itemId = z.string().describe("The item id given in the context. Never invent one.");

export const SendReply = defineAction({
  name: "SendReply",
  description: "Reply in the same Gmail thread with the given body. Outbound: use with ActionButton confirm.",
  params: z.object({ itemId, threadId: z.string(), body: z.string(), tone: z.string().optional() }),
});
export const ArchiveEmail = defineAction({
  name: "ArchiveEmail",
  description: "Archive the Gmail message (remove it from the inbox).",
  params: z.object({ itemId, messageId: z.string() }),
});
export const ApprovePR = defineAction({
  name: "ApprovePR",
  description: "Approve the GitHub pull request, with an optional review comment.",
  params: z.object({ itemId, owner: z.string(), repo: z.string(), number: z.number(), comment: z.string().optional() }),
});
export const RequestChanges = defineAction({
  name: "RequestChanges",
  description: "Request changes on the pull request. A comment is required.",
  params: z.object({ itemId, owner: z.string(), repo: z.string(), number: z.number(), comment: z.string() }),
});
export const CommentPR = defineAction({
  name: "CommentPR",
  description: "Leave a review comment on the pull request without approving.",
  params: z.object({ itemId, owner: z.string(), repo: z.string(), number: z.number(), comment: z.string() }),
});
export const CommentIssue = defineAction({
  name: "CommentIssue",
  description: "Comment on the GitHub issue.",
  params: z.object({ itemId, owner: z.string(), repo: z.string(), number: z.number(), comment: z.string() }),
});
export const CloseIssue = defineAction({
  name: "CloseIssue",
  description: "Close the GitHub issue.",
  params: z.object({ itemId, owner: z.string(), repo: z.string(), number: z.number() }),
});
export const RSVP = defineAction({
  name: "RSVP",
  description: "Answer a calendar invite: accepted, declined or tentative.",
  params: z.object({ itemId, eventId: z.string(), response: z.enum(["accepted", "declined", "tentative"]) }),
});
export const MoveEvent = defineAction({
  name: "MoveEvent",
  description: "Move a calendar event to a new start and end (ISO times), usually from a SlotPicker.",
  params: z.object({ itemId, eventId: z.string(), start: z.string(), end: z.string() }),
});
export const SendNudge = defineAction({
  name: "SendNudge",
  description: "Send a short follow-up in the same Gmail thread.",
  params: z.object({ itemId, threadId: z.string(), body: z.string() }),
});
export const Snooze = defineAction({
  name: "Snooze",
  description: "Hide the item until the given ISO time.",
  params: z.object({ itemId, until: z.string() }),
});
export const Dismiss = defineAction({
  name: "Dismiss",
  description: "Dismiss the item: it is not an action for the user.",
  params: z.object({ itemId }),
});
export const MarkDone = defineAction({
  name: "MarkDone",
  description: "Mark the item done without sending anything.",
  params: z.object({ itemId }),
});

export const OpenItem = defineAction({
  name: "OpenItem",
  description: "Open an inbox item's card (client only, read-only).",
  params: z.object({ itemId }),
});

export const actions = [OpenItem, SendReply, ArchiveEmail, ApprovePR, RequestChanges, CommentPR, CommentIssue, CloseIssue, RSVP, MoveEvent, SendNudge, Snooze, Dismiss, MarkDone];

/* ---------- Composer (compose library only) ---------- */
// The card passes its fields as strings; the client builds a ComposeAction (src/lib/compose.ts fieldsToAction),
// validates it, and POSTs it to /api/compose/execute, which validates it again. Positional order = CARD_FIELDS.
const f = z.string().nullable().optional();
export const ConfirmCompose = defineAction({
  name: "ConfirmCompose",
  description: "Run the proposed action (send the email, create the event, issue or task) with the card's current field values. Outbound: always behind an ActionButton confirm.",
  params: z.object({
    kind: z.string(),
    to: f, cc: f, subject: f, body: f, title: f, start: f, end: f, attendees: f, location: f, timezone: f,
    meet: z.boolean().nullable().optional(),
    target: f, issueType: f, due: f,
  }),
});
export const DiscardCompose = defineAction({
  name: "DiscardCompose",
  description: "Close the proposal without doing anything.",
  params: z.object({}),
});
export const composeActions = [ConfirmCompose, DiscardCompose];
