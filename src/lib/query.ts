"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { FeedItem, FeedResponse, Source } from "./schemas";

export class HttpError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

let redirecting = false;
/**
 * The session is gone: go to /login once. A full load on purpose, so the in-memory app state is dropped too.
 * Never loops: skipped when already on /login or when a redirect is already under way.
 */
export function onUnauthorized() {
  if (typeof window === "undefined" || redirecting || window.location.pathname.startsWith("/login")) return;
  redirecting = true;
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full load on purpose (drop app state)
  window.location.assign("/login");
}

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  } catch {
    throw new HttpError(typeof navigator !== "undefined" && !navigator.onLine ? "You're offline." : "Couldn't reach Actionbox. Check your connection.", 0, "network");
  }
  const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
  if (res.status === 401) onUnauthorized();
  if (!res.ok) throw new HttpError(body.error ?? `Request failed (${res.status})`, res.status, body.code);
  return body as T;
}

export const FEED_KEY = ["feed"] as const;

export function useFeed() {
  return useQuery({ queryKey: FEED_KEY, queryFn: () => api<FeedResponse>("/api/items"), refetchInterval: 5 * 60_000 });
}

/** Optimistically removes an item from the open list; returns a rollback. */
export function useFeedEditor() {
  const qc = useQueryClient();
  return {
    remove(id: string, to: "done" | "snoozed" | "dismissed") {
      const prev = qc.getQueryData<FeedResponse>(FEED_KEY);
      if (prev) {
        const item = prev.items.find((i) => i.id === id);
        const items = prev.items.filter((i) => i.id !== id);
        const moved: FeedItem | undefined = item ? { ...item, status: to } : undefined;
        qc.setQueryData<FeedResponse>(FEED_KEY, {
          ...prev,
          items,
          snoozed: to === "snoozed" && moved ? [moved, ...prev.snoozed] : prev.snoozed,
          burned: to === "done" && moved ? [moved, ...prev.burned] : prev.burned,
          stats: {
            ...prev.stats,
            open: items.length,
            snoozed: prev.stats.snoozed + (to === "snoozed" ? 1 : 0),
            burned: prev.stats.burned + (to === "done" ? 1 : 0),
            burnedWeek: prev.stats.burnedWeek + (to === "done" ? 1 : 0),
            minutesToday: prev.stats.minutesToday + (to === "done" ? 4 : 0),
          },
        });
      }
      return () => prev && qc.setQueryData(FEED_KEY, prev);
    },
    refresh: () => qc.invalidateQueries({ queryKey: FEED_KEY }),
  };
}

export type SyncProblem = { toolkit: Source; message: string };

/** Syncs one toolkit per request (each under the 60 s limit). Returns the toolkits that failed, with a short reason. */
export async function syncAll(sources: Source[], onStep: (s: Source | null) => void) {
  const errors: SyncProblem[] = [];
  for (const s of sources) {
    onStep(s);
    try {
      const r = await api<{ results: { toolkit: string; error?: string; overLimit?: number }[] }>("/api/sync", { method: "POST", body: JSON.stringify({ toolkit: s }) });
      for (const x of r.results) {
        if (x.error) errors.push({ toolkit: s, message: x.error });
        else if (x.overLimit) errors.push({ toolkit: s, message: `Monthly limit reached: ${x.overLimit} new item${x.overLimit === 1 ? "" : "s"} not added. See Plan & billing to upgrade.` });
      }
    } catch (e) {
      errors.push({ toolkit: s, message: (e as Error).message });
    }
  }
  onStep(null);
  return errors;
}
