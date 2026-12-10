import "server-only";
import { ToolkitSlug, type CatalogueApp } from "@/lib/toolkits";
import { composio } from "./composio";

const TTL = 60 * 60_000;
let cache: { at: number; apps: CatalogueApp[] } | null = null;
let inflight: Promise<CatalogueApp[]> | null = null;

type RawToolkit = {
  slug: string;
  name: string;
  meta?: { categories?: { name: string }[] };
  composioManagedAuthSchemes?: string[];
  authSchemes?: string[];
  noAuth?: boolean;
};

export function toApp(t: RawToolkit): CatalogueApp | null {
  if (!ToolkitSlug.safeParse(t.slug).success) return null;
  const managed = !t.noAuth && (t.composioManagedAuthSchemes ?? []).length > 0;
  const reason = managed
    ? undefined
    : t.noAuth
      ? "Works without an account, so there is nothing to connect."
      : `Needs ${(t.authSchemes ?? []).includes("API_KEY") ? "an API key" : "your own OAuth app"}. Set up an auth config in Composio first.`;
  return { slug: t.slug, name: t.name || t.slug, category: t.meta?.categories?.[0]?.name ?? "app", managed, reason };
}

/** The Composio toolkit catalogue (top 1,000 by usage), cached in memory for an hour. Server-only: uses COMPOSIO_API_KEY. */
export async function getCatalogue(): Promise<CatalogueApp[]> {
  if (cache && Date.now() - cache.at < TTL) return cache.apps;
  inflight ??= (async () => {
    try {
      const list = (await composio().toolkits.get({ sortBy: "usage", limit: 1000 })) as unknown as RawToolkit[];
      const apps = list.map(toApp).filter((a): a is CatalogueApp => a !== null);
      cache = { at: Date.now(), apps };
      return apps;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** The cached catalogue if warm, else null (and warms it in the background). Never blocks a request. */
export function peekCatalogue(): CatalogueApp[] | null {
  if (cache) return cache.apps;
  void getCatalogue().catch(() => undefined);
  return null;
}

export async function findApp(slug: string) {
  return (await getCatalogue()).find((a) => a.slug === slug) ?? null;
}
