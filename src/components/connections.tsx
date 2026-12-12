"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppLogo, AppTile, Button } from "@/components/ui";
import { useToast } from "@/components/toast";
import { api, FEED_KEY, HttpError, syncAll } from "@/lib/query";
import { ErrorState, TilesSkeleton } from "@/components/states";
import { SOURCE_NAME } from "@/lib/feed";
import { isCore, type CatalogueApp, type CataloguePage } from "@/lib/toolkits";
import type { AppConnection, ConnectionInfo, Source } from "@/lib/schemas";

const STATUS_TEXT: Record<ConnectionInfo["status"], string> = {
  none: "Not connected", initiated: "Connecting", active: "Connected", failed: "Needs attention", expired: "Needs attention",
};
const BLURB: Record<Source, string> = {
  gmail: "Threads waiting on your reply, and people you're waiting on.",
  github: "Pull requests that need your review, and issues assigned to you.",
  googlecalendar: "Unanswered invites and overlapping meetings.",
};

type ConnectionsResponse = { connections: ConnectionInfo[]; apps?: AppConnection[]; demo: boolean };

export function Connections({ from, connectedParam }: { from: "connections" | "onboarding"; connectedParam?: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { data, refetch, error: connError, isLoading: connLoading } = useQuery({ queryKey: ["connections"], queryFn: () => api<ConnectionsResponse>("/api/connections") });
  const [busy, setBusy] = useState<string | null>(null);
  const [syncing, setSyncing] = useState<Source | null>(null);
  const demo = data?.demo ?? false;
  const announced = useRef<string | null>(null);

  // After Composio's redirect: re-check status, then run the first sync for that app (core apps only).
  useEffect(() => {
    if (!connectedParam || !data || demo) return;
    const c = data.connections.find((x) => x.toolkit === connectedParam);
    const extra = data.apps?.find((x) => x.toolkit === connectedParam);
    if (c?.status === "active" && !c.lastSyncAt) {
      void syncAll([c.toolkit], setSyncing).then((errs) => {
        refetch();
        qc.invalidateQueries({ queryKey: FEED_KEY });
        if (errs.length) toast({ kind: "error", text: `Couldn't sync ${SOURCE_NAME[c.toolkit]} yet.`, actionLabel: "Retry", onAction: () => void syncAll([c.toolkit], setSyncing).then(() => { refetch(); qc.invalidateQueries({ queryKey: FEED_KEY }); }), ms: 8000 });
      });
    } else if (extra?.status === "active" && announced.current !== extra.toolkit) {
      announced.current = extra.toolkit;
      toast({ text: `${extra.name} connected. No inbox actions for it yet.` });
      qc.invalidateQueries({ queryKey: FEED_KEY });
    } else if (c?.status === "initiated" || extra?.status === "initiated") {
      const t = setTimeout(() => refetch(), 2000);
      return () => clearTimeout(t);
    }
  }, [connectedParam, data, demo, refetch, qc, toast]);

  async function connect(toolkit: string, name: string) {
    if (demo && isCore(toolkit)) { toast({ text: "Demo apps are already connected. Sign up to use your own." }); return; }
    setBusy(toolkit);
    try {
      const { redirectUrl, alreadyConnected, simulated } = await api<{ redirectUrl: string | null; alreadyConnected?: boolean; simulated?: boolean }>("/api/connect", {
        method: "POST",
        body: JSON.stringify({ toolkit, from }),
      });
      if (redirectUrl && /^https:\/\//.test(redirectUrl)) {
        window.location.assign(redirectUrl); // Composio's hosted sign-in page (another origin).
        return;
      }
      await refetch();
      qc.invalidateQueries({ queryKey: FEED_KEY });
      setBusy(null);
      if (simulated) toast({ text: `${name} connected (simulated). No inbox actions for it yet.` });
      else if (alreadyConnected && isCore(toolkit)) {
        toast({ text: `${SOURCE_NAME[toolkit]} is already connected. Syncing now.` });
        await syncAll([toolkit], setSyncing);
        await refetch();
        qc.invalidateQueries({ queryKey: FEED_KEY });
      } else if (alreadyConnected) toast({ text: `${name} is already connected.` });
    } catch (e) {
      toast({ kind: "error", text: `Couldn't connect ${name}. ${(e as Error).message}`, actionLabel: "Retry", onAction: () => void connect(toolkit, name), ms: 8000 });
      setBusy(null);
    }
  }
  async function disconnect(toolkit: string, name: string) {
    if (!confirm(isCore(toolkit) ? `Disconnect ${name}? Its open items are removed.` : `Disconnect ${name}?`)) return;
    setBusy(toolkit);
    try {
      await api("/api/connections", { method: "DELETE", body: JSON.stringify({ toolkit }) });
      await refetch();
      qc.invalidateQueries({ queryKey: FEED_KEY });
    } catch (e) {
      toast({ kind: "error", text: `Couldn't disconnect ${name}. ${(e as Error).message}` });
    }
    setBusy(null);
  }

  const conns = data?.connections ?? (["gmail", "github", "googlecalendar"] as Source[]).map((toolkit) => ({ toolkit, status: "none" as const, lastSyncAt: null }));
  const anyActive = conns.some((c) => c.status === "active");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {connError && !data && (
        <ErrorState message={connError instanceof HttpError && connError.status === 0 ? connError.message : "Couldn't load your connections."} onRetry={() => void refetch()} />
      )}
      {connLoading && !data ? <TilesSkeleton n={3} /> : (
      <div className="ab-coretiles" aria-busy={!!syncing}>
        {conns.map((c) => (
          <AppTile key={c.toolkit} toolkit={c.toolkit} name={SOURCE_NAME[c.toolkit]} status={c.status === "active" ? "connected" : c.status === "initiated" ? "connecting" : c.status === "none" ? "off" : "attention"}
            meta={`${STATUS_TEXT[c.status]}${c.lastSyncAt ? ` · synced ${new Date(c.lastSyncAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}` : ""}${syncing === c.toolkit ? " · syncing…" : ""}`}>
            <span style={{ fontSize: 14 }}>{BLURB[c.toolkit]}</span>
            <div style={{ display: "flex", gap: 8 }}>
              {c.status === "active" ? (
                <Button size="sm" onClick={() => void disconnect(c.toolkit, SOURCE_NAME[c.toolkit])} disabled={busy === c.toolkit || demo} aria-busy={busy === c.toolkit || undefined}>{busy === c.toolkit ? "Disconnecting…" : "Disconnect"}</Button>
              ) : (
                <Button variant={c.status === "none" ? "default" : "danger"} onClick={() => void connect(c.toolkit, SOURCE_NAME[c.toolkit])} disabled={busy === c.toolkit} aria-busy={busy === c.toolkit || undefined}>
                  {busy === c.toolkit ? "Opening…" : c.status === "none" ? "Connect" : c.status === "initiated" ? "Finish connecting" : "Reconnect"}
                </Button>
              )}
            </div>
          </AppTile>
        ))}
      </div>
      )}
      {from === "onboarding" && (
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <Link className={`ab-btn ${anyActive ? "ab-btn-go" : ""}`} href="/inbox" aria-disabled={!anyActive}>{anyActive ? "Open my inbox" : "Connect one app to continue"}</Link>
          <a className="ab-bracket ab-bracket-ink" href="/demo">Try the demo instead</a>
        </div>
      )}
      <p className="ab-muted" style={{ fontSize: 13, margin: 0 }}>
        Sign-in to each app runs on Composio&apos;s hosted page. Actionbox stores item summaries and ids, never your passwords or full message bodies. Outbound actions always ask you to confirm.
      </p>
      {from === "connections" && <AllApps apps={data?.apps ?? []} busy={busy} onConnect={connect} onDisconnect={disconnect} />}
    </div>
  );
}

/** "All apps": the Composio catalogue, searchable and paginated. Extra apps connect but get no inbox actions yet. */
function AllApps({ apps, busy, onConnect, onDisconnect }: {
  apps: AppConnection[];
  busy: string | null;
  onConnect: (slug: string, name: string) => Promise<void>;
  onDisconnect: (slug: string, name: string) => Promise<void>;
}) {
  const toast = useToast();
  const [input, setInput] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => { setQ(input); setPage(1); }, 250);
    return () => clearTimeout(t);
  }, [input]);
  const { data, isFetching, isLoading, error, refetch } = useQuery({
    queryKey: ["toolkits", q, page],
    queryFn: () => api<CataloguePage>(`/api/toolkits?q=${encodeURIComponent(q)}&page=${page}`),
    placeholderData: keepPreviousData,
    staleTime: 10 * 60_000,
  });
  const status = new Map(apps.map((a) => [a.toolkit, a.status]));

  return (
    <section className="ab-group" aria-labelledby="all-apps" style={{ gap: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: 12, justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <h2 id="all-apps" className="ab-heading" style={{ fontSize: 24 }}>All apps</h2>
          <span className="ab-mono ab-muted" style={{ fontSize: 12 }}>
            {data ? `${data.total} APPS VIA COMPOSIO${data.demo ? " · DEMO LIST" : ""}` : "LOADING CATALOGUE…"}
          </span>
        </div>
        <label className="ab-field" style={{ flex: "0 1 320px" }}>
          <span className="ab-label">Search apps</span>
          <input className="ab-input" type="search" name="app-search" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Notion, Slack, CRM…" />
        </label>
      </div>
      {error && <ErrorState message="Couldn't load the app catalogue." onRetry={() => void refetch()} />}
      {data && data.items.length === 0 && <div className="ab-empty" role="status">No apps match “{q}”. Try another name or a category like CRM.</div>}
      {isLoading && !data && !error && <TilesSkeleton n={6} min={220} h={140} />}
      <ul className="ab-catalogue" aria-busy={isFetching}>
        {(data?.items ?? []).map((a) => (
          <CatalogueTile key={a.slug} app={a} status={status.get(a.slug) ?? "none"} busy={busy === a.slug}
            onConnect={() => void onConnect(a.slug, a.name)} onDisconnect={() => void onDisconnect(a.slug, a.name)}
            onBlocked={() => toast({ text: `${a.name}: ${a.reason ?? "needs setup first."}` })} />
        ))}
      </ul>
      {data && data.pages > 1 && (
        <nav aria-label="Catalogue pages" style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Button size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={data.page <= 1}>← Prev</Button>
          <span className="ab-mono ab-muted" style={{ fontSize: 12 }}>PAGE {data.page} OF {data.pages}</span>
          <Button size="sm" onClick={() => setPage((p) => Math.min(data.pages, p + 1))} disabled={data.page >= data.pages}>Next →</Button>
        </nav>
      )}
    </section>
  );
}

function CatalogueTile({ app, status, busy, onConnect, onDisconnect, onBlocked }: {
  app: CatalogueApp;
  status: ConnectionInfo["status"];
  busy: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  onBlocked: () => void;
}) {
  const connected = status === "active";
  const reasonId = `why-${app.slug}`;
  return (
    <li className={`ab-apptile${connected ? " is-connected" : ""}`} data-toolkit={app.slug}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
        <AppLogo toolkit={app.slug} size={32} pad={5} />
        <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
          <span className="ab-apptile-name">{app.name}</span>
          <span className="ab-label ab-muted ab-apptile-cat">{app.category}</span>
        </div>
      </div>
      <span className="ab-apptile-status">
        {connected ? "Connected · no inbox actions yet" : status === "initiated" ? "Connecting…" : status === "failed" || status === "expired" ? "Needs attention" : app.managed ? "One-click connect" : "Needs setup"}
      </span>
      {connected ? (
        <Button size="sm" onClick={onDisconnect} disabled={busy}>Disconnect</Button>
      ) : app.managed ? (
        <Button size="sm" onClick={onConnect} disabled={busy}>{busy ? "Opening…" : status === "none" ? "Connect" : "Reconnect"}</Button>
      ) : (
        <span title={app.reason} style={{ display: "inline-flex" }}>
          <button type="button" className="ab-btn ab-btn-sm" aria-disabled="true" aria-describedby={reasonId} onClick={onBlocked}>Needs setup</button>
          <span id={reasonId} className="ab-sr">{app.reason}</span>
        </span>
      )}
    </li>
  );
}
