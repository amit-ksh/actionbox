"use client";
import { useSyncExternalStore } from "react";

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => { window.removeEventListener("online", cb); window.removeEventListener("offline", cb); };
}

/** True while the browser reports no network (FR-9: show "Offline" and pause actions). */
export function useOffline() {
  return useSyncExternalStore(subscribe, () => !navigator.onLine, () => false);
}
