"use client";
import { useEffect, useRef, useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import { library, askLibrary } from "@/openui/library";

export const FALLBACK_MARK = "\n<<<AB_FALLBACK>>>\n";
export type UiEvent = { type: string; params: Record<string, unknown>; humanFriendlyMessage?: string };

const memo = new Map<string, string>();

/** Streams OpenUI Lang from `url` (GET or POST) and renders it with the Actionbox library. */
export function OpenUIView({
  url,
  body,
  cacheKey,
  kind = "card",
  fallback,
  onAction,
  onSource,
}: {
  url: string;
  body?: unknown;
  cacheKey?: string;
  kind?: "card" | "ask";
  fallback?: string;
  onAction: (e: UiEvent) => void;
  onSource?: (s: string) => void;
}) {
  const [text, setText] = useState<string | null>(cacheKey ? memo.get(cacheKey) ?? null : null);
  const [streaming, setStreaming] = useState(false);
  const [failed, setFailed] = useState(false);
  const onSourceRef = useRef(onSource);
  onSourceRef.current = onSource;

  useEffect(() => {
    if (cacheKey && memo.has(cacheKey)) {
      onSourceRef.current?.("memory");
      return;
    }
    const ctrl = new AbortController();
    let acc = "";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset when the stream source changes
    setText(null);
    setFailed(false);
    setStreaming(true);
    (async () => {
      try {
        const res = await fetch(url, {
          method: body ? "POST" : "GET",
          headers: body ? { "content-type": "application/json" } : undefined,
          body: body ? JSON.stringify(body) : undefined,
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) throw new Error(String(res.status));
        onSourceRef.current?.(res.headers.get("x-card-source") ?? "model");
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let last = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += dec.decode(value, { stream: true });
          const i = acc.indexOf(FALLBACK_MARK.trim());
          if (i >= 0) {
            onSourceRef.current?.("template");
            continue;
          }
          const now = performance.now();
          if (now - last > 50) {
            last = now;
            setText(clean(acc));
          }
        }
        const i = acc.indexOf(FALLBACK_MARK.trim());
        const final = i >= 0 ? acc.slice(i + FALLBACK_MARK.trim().length).trim() : clean(acc);
        if (cacheKey) memo.set(cacheKey, final);
        setText(final);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        if (fallback) {
          onSourceRef.current?.("template");
          setText(fallback);
        } else setFailed(true);
      } finally {
        setStreaming(false);
      }
    })();
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, cacheKey, JSON.stringify(body ?? null)]);

  if (failed) return <div className="ab-callout ab-callout-warn">Couldn&apos;t build this view. Try again.</div>;
  if (!text) return <Skeleton />;
  return (
    <Renderer
      library={kind === "ask" ? askLibrary : library}
      response={text}
      isStreaming={streaming}
      onAction={(e) => onAction(e as unknown as UiEvent)}
    />
  );
}

function clean(s: string) {
  return s.replace(/^\s*```[a-z-]*\s*\n?/i, "").replace(/```\s*$/g, "");
}

export function Skeleton() {
  return (
    <div className="ab-card is-open" aria-busy="true" aria-label="Building the card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 12 }}>
      <div className="ab-skeleton" style={{ height: 22, width: "40%" }} />
      <div className="ab-skeleton" style={{ height: 30, width: "80%" }} />
      <div className="ab-skeleton" style={{ height: 70 }} />
      <div className="ab-skeleton" style={{ height: 44, width: "50%" }} />
    </div>
  );
}

export function forgetCard(prefix: string) {
  for (const k of memo.keys()) if (k.startsWith(prefix)) memo.delete(k);
}
