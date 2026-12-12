"use client";
import "@/lib/zod-config";
import { useState, type ReactNode } from "react";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { get, set, del, keys } from "idb-keyval";
import { ToastProvider } from "@/components/toast";

const CACHE_PREFIX = "ab-cache-";

/** Deletes every persisted query cache (all users and the demo) from IndexedDB. Used on sign-out. */
export async function clearPersistedCaches() {
  try {
    const all = await keys();
    await Promise.all(all.filter((k) => typeof k === "string" && k.startsWith(CACHE_PREFIX)).map((k) => del(k)));
  } catch {
    /* IndexedDB unavailable (private mode): nothing persisted */
  }
}

const storage = {
  getItem: (k: string) => get<string>(k).then((v) => v ?? null),
  setItem: (k: string, v: string) => set(k, v),
  removeItem: (k: string) => del(k),
};

export function Providers({ children, cacheKey }: { children: ReactNode; cacheKey: string }) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, gcTime: 1000 * 60 * 60 * 24, retry: 1, refetchOnWindowFocus: true } } }),
  );
  const [persister] = useState(() =>
    typeof window === "undefined" ? undefined : createAsyncStoragePersister({ storage, key: `${CACHE_PREFIX}${cacheKey}`, throttleTime: 1000 }),
  );
  return (
    <PersistQueryClientProvider client={client} persistOptions={{ persister: persister!, maxAge: 1000 * 60 * 60 * 24, buster: "v1" }}>
      <ToastProvider>{children}</ToastProvider>
    </PersistQueryClientProvider>
  );
}
