import { z } from "zod";
import { Source } from "./schemas";

/** A Composio toolkit slug as accepted by /api/connect and /api/connections. */
export const ToolkitSlug = z.string().regex(/^[a-z0-9_]{2,60}$/);

/** The three apps Actionbox syncs and acts on. Every other toolkit is "connected, no inbox actions yet". */
export const CORE: readonly Source[] = Source.options;
export const isCore = (slug: string): slug is Source => (CORE as readonly string[]).includes(slug);

/** One tile in the "All apps" catalogue. `managed` = Composio-managed OAuth, so one-click connect works. */
export type CatalogueApp = { slug: string; name: string; category: string; managed: boolean; reason?: string };
export type CataloguePage = { items: CatalogueApp[]; total: number; page: number; pages: number; demo: boolean };

export const PAGE_SIZE = 24;

/** Filters by name, slug or category and returns one page. Core apps are listed above, so they are left out. */
export function pageOf(all: CatalogueApp[], q: string, page: number, size = PAGE_SIZE): Omit<CataloguePage, "demo"> {
  const needle = q.trim().toLowerCase();
  const list = all.filter((a) => !isCore(a.slug) && (!needle || a.name.toLowerCase().includes(needle) || a.slug.includes(needle) || a.category.toLowerCase().includes(needle)));
  const pages = Math.max(1, Math.ceil(list.length / size));
  const p = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return { items: list.slice((p - 1) * size, p * size), total: list.length, page: p, pages };
}

/** Display name for a connected toolkit when the catalogue is not at hand. */
export function prettySlug(slug: string) {
  return slug.split("_").map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(" ");
}

/** Demo catalogue: the apps in design/assets/app-logos. Two are "needs setup" to show that state. */
export const DEMO_CATALOGUE: CatalogueApp[] = [
  { slug: "gmail", name: "Gmail", category: "email", managed: true },
  { slug: "github", name: "GitHub", category: "developer tools", managed: true },
  { slug: "googlecalendar", name: "Google Calendar", category: "scheduling", managed: true },
  { slug: "slack", name: "Slack", category: "team chat", managed: true },
  { slug: "notion", name: "Notion", category: "productivity", managed: true },
  { slug: "linear", name: "Linear", category: "project management", managed: true },
  { slug: "googledrive", name: "Google Drive", category: "file management", managed: true },
  { slug: "googlesheets", name: "Google Sheets", category: "spreadsheets", managed: true },
  { slug: "googlemeet", name: "Google Meet", category: "video conferencing", managed: true },
  { slug: "outlook", name: "Outlook", category: "email", managed: true },
  { slug: "jira", name: "Jira", category: "project management", managed: true },
  { slug: "hubspot", name: "HubSpot", category: "crm", managed: true },
  { slug: "airtable", name: "Airtable", category: "databases", managed: true },
  { slug: "asana", name: "Asana", category: "project management", managed: true },
  { slug: "clickup", name: "ClickUp", category: "project management", managed: true },
  { slug: "trello", name: "Trello", category: "project management", managed: true },
  { slug: "discord", name: "Discord", category: "team chat", managed: true },
  { slug: "figma", name: "Figma", category: "design", managed: true },
  { slug: "gitlab", name: "GitLab", category: "developer tools", managed: true },
  { slug: "microsoft_teams", name: "Microsoft Teams", category: "team chat", managed: true },
  { slug: "salesforce", name: "Salesforce", category: "crm", managed: true },
  { slug: "zoom", name: "Zoom", category: "video conferencing", managed: true },
  { slug: "sentry", name: "Sentry", category: "developer tools", managed: false, reason: "Needs an API key. Set up an auth config in Composio first." },
  { slug: "stripe", name: "Stripe", category: "payments", managed: false, reason: "Needs an API key. Set up an auth config in Composio first." },
];
