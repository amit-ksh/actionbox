"use client";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppTile, Button } from "@/components/ui";
import { useToast } from "@/components/toast";
import { api, FEED_KEY, syncAll } from "@/lib/query";
import { SOURCE_NAME } from "@/lib/feed";
import type { ConnectionInfo, Source } from "@/lib/schemas";

const STATUS_TEXT: Record<ConnectionInfo["status"], string> = {
  none: "Not connected", initiated: "Connecting", active: "Connected", failed: "Needs attention", expired: "Needs attention",
};
const BLURB: Record<Source, string> = {
  gmail: "Threads waiting on your reply, and people you're waiting on.",
  github: "Pull requests that need your review, and issues assigned to you.",
  googlecalendar: "Unanswered invites and overlapping meetings.",
};

export function Connections({ from, connectedParam }: { from: "connections" | "onboarding"; connectedParam?: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { data, refetch } = useQuery({ queryKey: ["connections"], queryFn: () => api<{ connections: ConnectionInfo[]; demo: boolean }>("/api/connections") });
  const [busy, setBusy] = useState<Source | null>(null);
  const [syncing, setSyncing] = useState<Source | null>(null);
  const demo = data?.demo ?? false;

  // After Composio's redirect: re-check status, then run the first sync for that app.
  useEffect(() => {
    if (!connectedParam || !data || demo) return;
    const c = data.connections.find((x) => x.toolkit === connectedParam);
    if (c?.status === "active" && !c.lastSyncAt) {
      void syncAll([c.toolkit], setSyncing).then(() => { refetch(); qc.invalidateQueries({ queryKey: FEED_KEY }); });
    } else if (c?.status === "initiated") {
      const t = setTimeout(() => refetch(), 2000);
      return () => clearTimeout(t);
    }
  }, [connectedParam, data, demo, refetch, qc]);

  async function connect(toolkit: Source) {
    if (demo) { toast({ text: "Demo apps are already connected. Sign up to use your own." }); return; }
    setBusy(toolkit);
    try {
      const { redirectUrl, alreadyConnected } = await api<{ redirectUrl: string | null; alreadyConnected?: boolean }>("/api/connect", { method: "POST", body: JSON.stringify({ toolkit, from }) });
      if (redirectUrl && /^https:\/\//.test(redirectUrl)) window.location.assign(redirectUrl);
      else {
        await refetch();
        setBusy(null);
        if (alreadyConnected) {
          toast({ text: `${SOURCE_NAME[toolkit]} is already connected. Syncing now.` });
          await syncAll([toolkit], setSyncing);
          await refetch();
          qc.invalidateQueries({ queryKey: FEED_KEY });
        }
      }
    } catch (e) {
      toast({ kind: "error", text: (e as Error).message });
      setBusy(null);
    }
  }
  async function disconnect(toolkit: Source) {
    if (!confirm(`Disconnect ${SOURCE_NAME[toolkit]}? Its open items are removed.`)) return;
    setBusy(toolkit);
    try {
      await api("/api/connections", { method: "DELETE", body: JSON.stringify({ toolkit }) });
      await refetch();
      qc.invalidateQueries({ queryKey: FEED_KEY });
    } catch (e) {
      toast({ kind: "error", text: (e as Error).message });
    }
    setBusy(null);
  }

  const conns = data?.connections ?? (["gmail", "github", "googlecalendar"] as Source[]).map((toolkit) => ({ toolkit, status: "none" as const, lastSyncAt: null }));
  const anyActive = conns.some((c) => c.status === "active");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 20 }}>
        {conns.map((c) => (
          <AppTile key={c.toolkit} toolkit={c.toolkit} name={SOURCE_NAME[c.toolkit]} status={c.status === "active" ? "connected" : c.status === "initiated" ? "connecting" : c.status === "none" ? "off" : "attention"}
            meta={`${STATUS_TEXT[c.status]}${c.lastSyncAt ? ` · synced ${new Date(c.lastSyncAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}` : ""}${syncing === c.toolkit ? " · syncing…" : ""}`}>
            <span style={{ fontSize: 14 }}>{BLURB[c.toolkit]}</span>
            <div style={{ display: "flex", gap: 8 }}>
              {c.status === "active" ? (
                <Button size="sm" onClick={() => void disconnect(c.toolkit)} disabled={busy === c.toolkit || demo}>Disconnect</Button>
              ) : (
                <Button variant={c.status === "none" ? "default" : "danger"} onClick={() => void connect(c.toolkit)} disabled={busy === c.toolkit}>
                  {busy === c.toolkit ? "Opening…" : c.status === "none" ? "Connect" : c.status === "initiated" ? "Finish connecting" : "Reconnect"}
                </Button>
              )}
            </div>
          </AppTile>
        ))}
      </div>
      {from === "onboarding" && (
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <a className={`ab-btn ${anyActive ? "ab-btn-go" : ""}`} href="/inbox" aria-disabled={!anyActive}>{anyActive ? "Open my inbox" : "Connect one app to continue"}</a>
          <a className="ab-bracket ab-bracket-ink" href="/demo">Try the demo instead</a>
        </div>
      )}
      <p className="ab-muted" style={{ fontSize: 13, margin: 0 }}>Sign-in to each app runs on Composio&apos;s hosted page. Actionbox stores item summaries and ids, never your passwords.</p>
    </div>
  );
}
