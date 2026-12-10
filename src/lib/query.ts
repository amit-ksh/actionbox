"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { FeedItem, FeedResponse, Source } from "./schemas";

export class HttpError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  const body = await res.json().catch(() => ({}));
  // A full load on purpose: the session is gone, so drop the in-memory app state too.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  if (res.status === 401 && typeof window !== "undefined") window.location.href = "/login";
  if (!res.ok) throw new HttpError((body as { error?: string }).error ?? `Request failed (${res.status})`, res.status);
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

export async function syncAll(sources: Source[], onStep: (s: Source | null) => void) {
  const errors: string[] = [];
  for (const s of sources) {
    onStep(s);
    try {
      const r = await api<{ results: { toolkit: string; error?: string }[] }>("/api/sync", { method: "POST", body: JSON.stringify({ toolkit: s }) });
      for (const x of r.results) if (x.error) errors.push(`${x.toolkit}: ${x.error}`);
    } catch (e) {
      errors.push(`${s}: ${(e as Error).message}`);
    }
  }
  onStep(null);
  return errors;
}
