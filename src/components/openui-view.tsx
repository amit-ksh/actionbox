"use client";
import { useEffect, useRef, useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import { library, askLibrary } from "@/openui/library";
import { CardSkeleton, ErrorState } from "@/components/states";
import { onUnauthorized } from "@/lib/query";

export const FALLBACK_MARK = "\n<<<AB_FALLBACK>>>\n";
export type UiEvent = { type: string; params: Record<string, unknown>; humanFriendlyMessage?: string };

/** Client-side cap on one card or answer stream (the server also falls back to the template at 12 s). */
const STREAM_TIMEOUT_MS = 12_000;
/** Ask answers may take longer (the server model has 20 s, then streams its own fallback). */
const ASK_TIMEOUT_MS = 25_000;

const memo = new Map<string, string>();

class HttpStatus extends Error {
  constructor(public status: number) {
    super(String(status));
  }
}

type Failure = "error" | "rate" | "timeout";

/**
 * Streams OpenUI Lang from `url` (GET or POST) and renders it with the Actionbox library.
 * States: skeleton until the first bytes, the streamed view, a "Showing a simple version" note when the server
 * or this client fell back to the template card, and an error with Retry when there is no fallback.
 */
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
  const [failed, setFailed] = useState<Failure | null>(null);
  const [simple, setSimple] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const onSourceRef = useRef(onSource);
  onSourceRef.current = onSource;

  useEffect(() => {
    if (cacheKey && memo.has(cacheKey)) {
      onSourceRef.current?.("memory");
      return;
    }
    const ctrl = new AbortController();
    let acc = "";
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, kind === "ask" ? ASK_TIMEOUT_MS : STREAM_TIMEOUT_MS);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset when the stream source changes
    setText(null);
    setFailed(null);
    setSimple(false);
    setStreaming(true);
    (async () => {
      try {
        const res = await fetch(url, {
          method: body ? "POST" : "GET",
          headers: body ? { "content-type": "application/json" } : undefined,
          body: body ? JSON.stringify(body) : undefined,
          signal: ctrl.signal,
        });
        if (res.status === 401) { onUnauthorized(); return; }
        if (!res.ok || !res.body) throw new HttpStatus(res.status);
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
            setSimple(true);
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
        if ((err as Error).name === "AbortError" && !timedOut) return;
        const rate = err instanceof HttpStatus && err.status === 429;
        if (fallback && !rate) {
          // Stream error or the 12 s cap: show the deterministic template card instead.
          onSourceRef.current?.("template");
          setSimple(true);
          setText(fallback);
        } else setFailed(rate ? "rate" : timedOut ? "timeout" : "error");
      } finally {
        clearTimeout(timer);
        setStreaming(false);
      }
    })();
    return () => { clearTimeout(timer); ctrl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, cacheKey, JSON.stringify(body ?? null), attempt]);

  if (failed) {
    const what = kind === "ask" ? "answer" : "card";
    const msg = failed === "rate" ? "Too many questions in a short time. Wait a minute, then try again."
      : failed === "timeout" ? `The ${what} took too long to build.`
      : `Couldn't build this ${what}.`;
    return <ErrorState message={msg} onRetry={() => { if (cacheKey) memo.delete(cacheKey); setAttempt((a) => a + 1); }} />;
  }
  if (!text) return <CardSkeleton label={kind === "ask" ? "Building the answer" : "Building the card"} />;
  return (
    <div className="ab-openui" aria-busy={streaming}>
      <Renderer
        library={kind === "ask" ? askLibrary : library}
        response={text}
        isStreaming={streaming}
        onAction={(e) => onAction(e as unknown as UiEvent)}
      />
      {simple && !streaming && <p className="ab-note" data-testid="simple-note">Showing a simple version</p>}
    </div>
  );
}

function clean(s: string) {
  return s.replace(/^\s*```[a-z-]*\s*\n?/i, "").replace(/```\s*$/g, "");
}

export function forgetCard(prefix: string) {
  for (const k of memo.keys()) if (k.startsWith(prefix)) memo.delete(k);
}
