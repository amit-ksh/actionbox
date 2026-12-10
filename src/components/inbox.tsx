"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AskBar, Button, FeedRow, SourceChip, StatTile } from "@/components/ui";
import { useToast } from "@/components/toast";
import { api, syncAll, useFeed, useFeedEditor, HttpError, type SyncProblem } from "@/lib/query";
import { useOffline } from "@/lib/online";
import { CardSkeleton, ErrorState, FeedRowsSkeleton } from "@/components/states";
import { bucketOf, BUCKETS, dueLabel, snoozePresets, SOURCE_NAME, ago } from "@/lib/feed";
import type { FeedItem, Source } from "@/lib/schemas";
import { templateCard } from "@/openui/templates";
import type { UiEvent } from "@/components/openui-view";
import { DO_INPUT_ID, DoBar, useConnectedApps } from "@/components/composer";

// The OpenUI renderer is lazy-loaded so the inbox shell paints first (06 §4).
const OpenUIView = dynamic(() => import("@/components/openui-view").then((m) => m.OpenUIView), {
  ssr: false,
  loading: () => <CardSkeleton />,
});
// The composer proposal (OpenUI compose library) loads on first use too.
const ComposePanel = dynamic(() => import("@/components/compose-panel").then((m) => m.ComposePanel), {
  ssr: false,
  loading: () => <CardSkeleton label="Drafting the action" />,
});

const SERVER_ACTIONS = new Set(["SendReply", "ArchiveEmail", "ApprovePR", "RequestChanges", "CommentPR", "CommentIssue", "CloseIssue", "RSVP", "MoveEvent", "SendNudge", "Snooze", "Dismiss", "MarkDone"]);
const DONE_TEXT: Record<string, string> = {
  SendReply: "Reply sent", SendNudge: "Nudge sent", ArchiveEmail: "Archived", ApprovePR: "PR approved", RequestChanges: "Changes requested",
  CommentPR: "Comment posted", CommentIssue: "Comment posted", CloseIssue: "Issue closed", RSVP: "RSVP sent", MoveEvent: "Event moved",
  MarkDone: "Marked done", Dismiss: "Dismissed", Snooze: "Snoozed",
};

function todayLine(syncedAt: string | null, syncing: Source | null, offline: boolean) {
  const d = new Date();
  const day = d.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short" }).toUpperCase().replace(",", "");
  if (offline) return `${day} · OFFLINE`;
  if (syncing) return `${day} · SYNCING ${SOURCE_NAME[syncing].toUpperCase()}…`;
  return `${day} · ${syncedAt ? `SYNCED ${ago(syncedAt).toUpperCase()}` : "NOT SYNCED YET"}`;
}

export function Inbox({ view = "open", onboardingHref }: { view?: "open" | "snoozed" | "burned"; onboardingHref?: string }) {
  const { data, isLoading, error, refetch, isRefetching } = useFeed();
  const editor = useFeedEditor();
  const toast = useToast();
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | Source>("all");
  const [selId, setSelId] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [burning, setBurning] = useState<Record<string, boolean>>({});
  const [syncing, setSyncing] = useState<Source | null>(null);
  const [ask, setAskOnly] = useState<string | null>(null);
  // The detail pane shows one of: a card, an Ask answer, or a composer proposal. Opening any closes the composer.
  const [compose, setCompose] = useState<{ text: string; id: number } | null>(null);
  const setAsk = useCallback((q: string | null) => { setAskOnly(q); setCompose(null); }, []);
  const [askInput, setAskInput] = useState("");
  const [help, setHelp] = useState(false);
  const offline = useOffline();
  const askRef = useRef<HTMLInputElement>(null);
  const demo = data?.demo ?? false;
  const mentionApps = useConnectedApps(data ? { connections: data.connections, apps: data.apps, demo: data.demo } : undefined);

  const list: FeedItem[] = useMemo(() => {
    if (!data) return [];
    const src = view === "snoozed" ? data.snoozed : view === "burned" ? data.burned : data.items;
    return src.filter((i) => filter === "all" || i.source === filter);
  }, [data, view, filter]);

  const groups = useMemo(() => {
    if (view !== "open") return [{ label: `${view.toUpperCase()} · ${list.length}`, items: list }];
    return BUCKETS.map((b) => {
      const items = list.filter((i) => bucketOf(i) === b);
      return { label: `${b} · ${items.length}`, items };
    }).filter((g) => g.items.length);
  }, [list, view]);
  const ordered = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const sel = ordered.find((i) => i.id === selId) ?? ordered[0] ?? null;

  // Sync on open when stale (> 5 min), and on Refresh. One toolkit per request (< 60 s each).
  const runSync = useCallback(async (only?: Source[]) => {
    if (!data || data.demo) {
      setSyncing("gmail");
      await new Promise((r) => setTimeout(r, 500));
      setSyncing(null);
      editor.refresh();
      return;
    }
    const active = data.connections.filter((c) => c.status === "active" && (!only || only.includes(c.toolkit))).map((c) => c.toolkit);
    if (!active.length) {
      toast({ text: "Connect an app first.", actionLabel: "Connect", onAction: () => router.push("/connections") });
      return;
    }
    const errors = await syncAll(active, setSyncing);
    await editor.refresh();
    // eslint-disable-next-line react-hooks/immutability -- Retry re-runs this same callback
    if (errors.length) toast({ kind: "error", text: syncProblemText(errors), actionLabel: "Retry", onAction: () => void runSync(errors.map((e) => e.toolkit)), ms: 8000 });
  }, [data, editor, toast, router]);

  const autoSynced = useRef(false);
  useEffect(() => {
    if (!data || autoSynced.current || data.demo) return;
    autoSynced.current = true;
    const stale = !data.syncedAt || Date.now() - Date.parse(data.syncedAt) > 5 * 60_000;
    if (stale && data.connections.some((c) => c.status === "active")) void runSync();
  }, [data, runSync]);

  const next = useCallback((id: string) => {
    const i = ordered.findIndex((x) => x.id === id);
    const n = ordered[i + 1] ?? ordered[i - 1];
    setSelId(n ? n.id : null);
  }, [ordered]);

  const resolve = useCallback(async (item: FeedItem, ev: { type: string; params: Record<string, unknown> }) => {
    if (offline) {
      toast({ kind: "error", text: "You're offline. Actions are paused." });
      return;
    }
    if (ev.params.itemId !== item.id) {
      console.warn("dropped action for another item", ev.type);
      return;
    }
    const to = ev.type === "Snooze" ? "snoozed" : ev.type === "Dismiss" ? "dismissed" : "done";
    setBurning((b) => ({ ...b, [item.id]: true }));
    await new Promise((r) => setTimeout(r, 420));
    const rollback = editor.remove(item.id, to);
    next(item.id);
    setSheet(false);
    setBurning((b) => { const c = { ...b }; delete c[item.id]; return c; });
    try {
      await api("/api/actions", { method: "POST", body: JSON.stringify({ action: { type: ev.type, params: ev.params }, confirmed: true, idempotencyKey: crypto.randomUUID() }) });
      const undoable = to !== "done" || ev.type === "MarkDone";
      toast({
        text: `${DONE_TEXT[ev.type] ?? "Done"}${demo && to === "done" && ev.type !== "MarkDone" ? " (simulated)" : ""}: ${item.title}`,
        actionLabel: undoable ? "Undo" : undefined,
        onAction: undoable ? async () => {
          try { await api("/api/items", { method: "PATCH", body: JSON.stringify({ id: item.id, status: "open" }) }); editor.refresh(); }
          catch (err) { toast({ kind: "error", text: err instanceof HttpError ? `Undo failed: ${err.message}` : "Undo failed. Try again." }); }
        } : undefined,
      });
      if (to === "done") maybeInstallPrompt();
      editor.refresh();
    } catch (e) {
      rollback();
      setSelId(item.id);
      // eslint-disable-next-line react-hooks/immutability -- Retry re-runs this same callback
      toast({ kind: "error", text: e instanceof HttpError ? e.message : "That didn't go through.", actionLabel: "Retry", onAction: () => void resolve(item, ev) });
    }
  }, [demo, editor, next, offline, toast]);

  const onAction = useCallback((e: UiEvent) => {
    if (e.type === "open_url") {
      const url = String((e.params as { url?: string }).url ?? "");
      if (/^https:\/\//.test(url)) window.open(url, "_blank", "noopener");
      return;
    }
    if (e.type === "OpenItem") {
      const id = String(e.params.itemId ?? "");
      if (ordered.some((i) => i.id === id)) { setAsk(null); setSelId(id); setSheet(true); }
      return;
    }
    if (!SERVER_ACTIONS.has(e.type)) {
      console.warn("ignored unknown action", e.type);
      return;
    }
    const target = ordered.find((i) => i.id === e.params.itemId);
    if (target) void resolve(target, e);
  }, [ordered, resolve, setAsk]);

  // Keyboard: j/k move, Enter open, e primary, s snooze, # dismiss, r refresh, / ask, ? help (06 §5).
  useEffect(() => {
    const h = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true]")) {
        if (ev.key === "Escape") (t as HTMLElement).blur();
        return;
      }
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const idx = sel ? ordered.findIndex((i) => i.id === sel.id) : -1;
      if (ev.key === "j" || ev.key === "ArrowDown") { const n = ordered[Math.min(ordered.length - 1, idx + 1)]; if (n) { setSelId(n.id); setAsk(null); document.getElementById(`row-${n.id}`)?.focus(); } ev.preventDefault(); }
      else if (ev.key === "k" || ev.key === "ArrowUp") { const n = ordered[Math.max(0, idx - 1)]; if (n) { setSelId(n.id); setAsk(null); document.getElementById(`row-${n.id}`)?.focus(); } ev.preventDefault(); }
      else if (ev.key === "Enter" && sel) { setSheet(true); setAsk(null); }
      else if (ev.key === "e" && sel) { (document.querySelector(".ab-detail [data-primary='1']") as HTMLButtonElement | null)?.click(); }
      else if (ev.key === "s" && sel && view === "open") { void resolve(sel, { type: "Snooze", params: { itemId: sel.id, until: snoozePresets()[2].until } }); }
      else if (ev.key === "#" && sel && view === "open") { void resolve(sel, { type: "Dismiss", params: { itemId: sel.id } }); }
      else if (ev.key === "r") { void runSync(); }
      else if (ev.key === "/") { ev.preventDefault(); askRef.current?.focus(); }
      else if (ev.key === "c" || ev.key === "@") { ev.preventDefault(); document.getElementById(DO_INPUT_ID)?.focus(); }
      else if (ev.key === "?") { setHelp((x) => !x); }
      else if (ev.key === "Escape") { setSheet(false); setHelp(false); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [ordered, sel, resolve, runSync, view, setAsk]);

  const counts = (s: Source) => (data ? (view === "open" ? data.items : view === "snoozed" ? data.snoozed : data.burned).filter((i) => i.source === s).length : 0);
  const total = data ? (view === "open" ? data.items : view === "snoozed" ? data.snoozed : data.burned).length : 0;
  const noConnections = data && !data.demo && data.connections.every((c) => c.status === "none");
  const allDone = data && view === "open" && data.items.length === 0;
  const attention = (data?.connections ?? []).filter((c) => c.status === "failed" || c.status === "expired");

  return (
    <>
      <div className="ab-topbar">
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <h1 className="ab-heading">{view === "snoozed" ? "Snoozed" : view === "burned" ? "Burned" : "Inbox"}</h1>
          <span className="ab-mono ab-muted" style={{ fontSize: 12 }}>{todayLine(data?.syncedAt ?? null, syncing, offline)}</span>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (askInput.trim()) { setAsk(askInput.trim()); setSheet(true); } }} style={{ display: "contents" }}>
          <AskBar ref={askRef} placeholder="What's blocking the release?" value={askInput} onChange={(e) => setAskInput(e.target.value)} />
        </form>
        <Button onClick={() => void runSync()} disabled={!!syncing || offline} aria-busy={!!syncing}>
          {syncing ? "Syncing…" : "Refresh"}
        </Button>
        {offline && <span className="ab-pill ab-pill-low" role="status">Offline</span>}
        <DoBar apps={mentionApps} disabled={offline}
          onSubmit={(text) => { setAskOnly(null); setCompose({ text, id: Date.now() }); setSheet(true); }} />
      </div>

      <div className="ab-stats">
        <StatTile label="Now" value={data?.stats.now ?? "–"} />
        <StatTile label="Open" value={data?.stats.open ?? "–"} tone="violet" />
        <StatTile label="Minutes saved today" value={data?.stats.minutesToday ?? "–"} />
        <StatTile label="Burned this week" value={data?.stats.burnedWeek ?? "–"} tone="lime" />
      </div>

      {error && !data && (
        <ErrorState message={error instanceof HttpError && error.status === 0 ? error.message : "Couldn't load your inbox."} onRetry={() => void refetch()} retryLabel={isRefetching ? "Retrying…" : "Retry"} />
      )}
      {attention.length > 0 && (
        <div className="ab-callout ab-errstate" role="status">
          <span><strong>Needs attention:</strong> {attention.map((c) => SOURCE_NAME[c.toolkit]).join(", ")} stopped syncing. Reconnect to keep your inbox fresh.</span>
          <Link className="ab-btn ab-btn-sm" href="/connections">Reconnect</Link>
        </div>
      )}

      <div className="ab-split">
        <section className="ab-feed" aria-label="Action items" aria-busy={isLoading && !data}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }} role="group" aria-label="Filter by app">
            <SourceChip label="All" count={total} on={filter === "all"} onClick={() => setFilter("all")} />
            {(["gmail", "github", "googlecalendar"] as Source[]).map((s) => (
              <SourceChip key={s} toolkit={s} label={SOURCE_NAME[s]} count={counts(s)} on={filter === s} onClick={() => setFilter(s)} />
            ))}
          </div>
          {isLoading && !data && <FeedRowsSkeleton n={4} />}
          {groups.map((g) => (
            <div key={g.label} className="ab-group">
              <span className="ab-label">{g.label}</span>
              {g.items.map((it) => (
                <SwipeRow key={it.id} enabled={view === "open"}
                  onRight={() => void resolve(it, { type: "MarkDone", params: { itemId: it.id } })}
                  onLeft={() => void resolve(it, { type: "Snooze", params: { itemId: it.id, until: snoozePresets()[1].until } })}>
                  <FeedRow id={`row-${it.id}`} toolkit={it.source} title={it.title} sub={it.summary} priority={it.priority}
                    selected={sel?.id === it.id && !ask && !compose} burning={burning[it.id]}
                    onClick={() => { setSelId(it.id); setAsk(null); setSheet(true); }} />
                </SwipeRow>
              ))}
            </div>
          ))}
          {data && list.length === 0 && total > 0 && <div className="ab-empty">Nothing here. Switch filters or press Refresh.</div>}
          {data && total === 0 && view !== "open" && <div className="ab-empty">Nothing {view} yet.</div>}
          {noConnections && (
            <div className="ab-empty" style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start" }}>
              Connect Gmail, GitHub or Calendar to fill your inbox.
              <Link className="ab-btn ab-btn-primary" href={onboardingHref ?? "/onboarding"}>Connect your apps</Link>
            </div>
          )}
        </section>

        {sheet && <div className="ab-sheet-backdrop" onClick={() => setSheet(false)} aria-hidden="true" />}
        <section className={`ab-detail${sheet ? " is-open" : ""}`} aria-label="Detail" aria-live="polite">
          <div className="ab-sheet-close"><button type="button" aria-label="Close" onClick={() => setSheet(false)} /></div>
          {compose ? (
            <ComposePanel key={compose.id} text={compose.text} offline={offline}
              onClose={() => { setCompose(null); setSheet(false); }}
              onEdit={() => { setCompose(null); setSheet(false); requestAnimationFrame(() => document.getElementById(DO_INPUT_ID)?.focus()); }} />
          ) : ask ? (
            <div className="ab-in" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <OpenUIView key={`ask:${ask}`} url="/api/ask" body={{ q: ask }} kind="ask" onAction={onAction} />
              <button type="button" className="ab-bracket ab-bracket-ink" style={{ alignSelf: "flex-start" }} onClick={() => setAsk(null)}>Back to the card</button>
            </div>
          ) : sel && view === "open" ? (
            <div className={`ab-in${burning[sel.id] ? " ab-burning" : ""}`} key={sel.id}>
              {/* Offline (FR-9): the fieldset disables every action button in the card natively. */}
              <fieldset className="ab-fieldset" disabled={offline} aria-describedby={offline ? "offline-note" : undefined}>
                <OpenUIView url={`/api/cards/${sel.id}`} cacheKey={`${sel.id}:${sel.version}`} fallback={templateCard(sel)} onAction={onAction} />
              </fieldset>
              {offline && <p id="offline-note" className="ab-note" role="status">Offline: actions are paused until you&apos;re back online.</p>}
              <p className="ab-hint">E burn · S snooze · J/K next · / ask · C do · ? keys. Generated with OpenUI, executed through Composio.</p>
            </div>
          ) : sel ? (
            <article className="ab-card is-open ab-in" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
              <span className="ab-label ab-muted">{view === "snoozed" ? `Back ${sel.snoozedUntil ? dueLabel({ ...sel, dueAt: sel.snoozedUntil, source: "googlecalendar" }) : "later"}` : `Burned ${sel.resolvedAt ? ago(sel.resolvedAt) : ""}`}</span>
              <h2 className="ab-card-title">{sel.title}</h2>
              <p className="ab-card-why">{sel.why ?? sel.summary}</p>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                {view === "snoozed" && <Button variant="primary" disabled={offline} onClick={async () => {
                  try { await api("/api/items", { method: "PATCH", body: JSON.stringify({ id: sel.id, status: "open" }) }); editor.refresh(); }
                  catch (e) { toast({ kind: "error", text: e instanceof HttpError ? e.message : "Couldn't wake it. Try again." }); }
                }}>Wake now</Button>}
                <a href={sel.url} target="_blank" rel="noreferrer" style={{ fontSize: 14, alignSelf: "center" }}>Open in {SOURCE_NAME[sel.source]} ↗</a>
              </div>
            </article>
          ) : allDone ? (
            <div className="ab-alldone ab-in">
              <h2 className="ab-display-l">All burned<br />down.</h2>
              <p style={{ margin: 0, fontSize: 15 }} className="ab-muted">
                Nothing needs you right now.{data && data.snoozed[0]?.snoozedUntil ? ` The next snoozed item returns ${dueLabel({ ...data.snoozed[0], dueAt: data.snoozed[0].snoozedUntil, source: "googlecalendar" })}.` : ""}
              </p>
              {demo ? (
                <a className="ab-btn ab-btn-primary" style={{ alignSelf: "flex-start" }} href="/demo">Reload demo items</a>
              ) : (
                <Button variant="primary" style={{ alignSelf: "flex-start" }} onClick={() => void runSync()}>Check again</Button>
              )}
            </div>
          ) : null}
        </section>
      </div>

      {help && (
        <div role="dialog" aria-label="Keyboard shortcuts" className="ab-card is-open ab-in" style={{ position: "fixed", right: 24, bottom: 24, zIndex: 50, padding: 20, width: 280 }}>
          <span className="ab-label">Keys</span>
          <ul className="ab-mono" style={{ fontSize: 13, paddingLeft: 0, listStyle: "none", margin: "10px 0 0", lineHeight: "24px" }}>
            <li>J / K · move</li><li>Enter · open</li><li>E · primary action</li><li>S · snooze till tomorrow</li><li># · dismiss</li><li>R · refresh</li><li>/ · ask</li><li>C · start an action</li><li>? · this help</li>
          </ul>
        </div>
      )}
    </>
  );
}

/* Swipe right = mark done, swipe left = snooze. Duplicated as buttons in the card (a11y). */
function SwipeRow({ children, onLeft, onRight, enabled }: { children: React.ReactNode; onLeft: () => void; onRight: () => void; enabled: boolean }) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const [dx, setDx] = useState(0);
  if (!enabled) return <>{children}</>;
  const down = (e: RPointerEvent) => { if (e.pointerType !== "touch") return; start.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; };
  const move = (e: RPointerEvent) => {
    if (!start.current) return;
    const x = e.clientX - start.current.x, y = e.clientY - start.current.y;
    if (Math.abs(y) > Math.abs(x) && Math.abs(dx) < 10) { start.current = null; setDx(0); return; }
    setDx(Math.max(-140, Math.min(140, x)));
  };
  const up = () => {
    if (dx > 90) onRight();
    else if (dx < -90) onLeft();
    start.current = null;
    setDx(0);
  };
  return (
    <div className="ab-swipe" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {dx !== 0 && (
        <div className="ab-swipe-hint" style={{ background: dx > 0 ? "var(--lime)" : "var(--violet-soft)", color: "var(--ink)" }}>
          <span>{dx > 0 ? "Done" : ""}</span><span>{dx < 0 ? "Snooze" : ""}</span>
        </div>
      )}
      <div style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: dx ? "none" : "transform 200ms" }}>{children}</div>
    </div>
  );
}

/** "Couldn't sync Gmail." or "Couldn't sync Gmail and GitHub." Names the apps; the details stay in the server log. */
function syncProblemText(errors: SyncProblem[]) {
  const names = [...new Set(errors.map((e) => SOURCE_NAME[e.toolkit] ?? e.toolkit))];
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
  return `Couldn't sync ${list}.`;
}

let prompted = false;
function maybeInstallPrompt() {
  if (prompted || typeof window === "undefined") return;
  prompted = true;
  window.dispatchEvent(new Event("ab:resolved"));
}
