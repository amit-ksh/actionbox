"use client";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AppLogo, Logo, MiniField } from "@/components/ui";
import { useFeed } from "@/lib/query";
import { SOURCE_NAME } from "@/lib/feed";

function syncLabel(iso: string | null, status: string) {
  if (status === "initiated") return "…";
  if (status !== "active") return "OFF";
  if (!iso) return "NEW";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  return m < 2 ? "LIVE" : m < 60 ? `${m}M` : `${Math.round(m / 60)}H`;
}

export function AppShell({ children, demo, userName }: { children: ReactNode; demo: boolean; userName?: string | null }) {
  const path = usePathname();
  const { data } = useFeed();
  const stats = data?.stats;
  const conns = data?.connections ?? [];
  const connected = conns.filter((c) => c.status !== "none");
  const burnedNow = data ? data.burned.length : 0;
  const nav = [
    { href: "/inbox", label: "Inbox", count: stats?.open },
    { href: "/inbox?view=snoozed", label: "Snoozed", count: stats?.snoozed },
    { href: "/inbox?view=burned", label: "Burned", count: stats?.burned },
    { href: "/connections", label: "Connections" },
    { href: "/settings", label: "Settings" },
  ];
  return (
    <div className="ab-app">
      {demo && (
        <div className="ab-banner" role="note">
          Demo: actions are simulated <a href="/login?mode=signup">Use your own apps ↗</a>
        </div>
      )}
      <div className="ab-app-grid">
        <aside className="ab-sidebar">
          <Logo href="/" />
          <nav className="ab-sidenav" aria-label="App">
            {nav.map((n) => {
              const active = n.href.includes("?") ? false : path === n.href;
              return (
                <a key={n.label} href={n.href} className={active ? "is-active" : undefined} aria-current={active ? "page" : undefined}>
                  ● {n.label}
                  {n.count != null && <span className="ab-count-n">{n.count}</span>}
                </a>
              );
            })}
          </nav>
          <div className="ab-side-apps">
            <span className="ab-label ab-muted">Connected</span>
            {connected.length === 0 && <span className="ab-muted" style={{ fontSize: 13 }}>No apps yet.</span>}
            {connected.map((c) => (
              <div key={c.toolkit} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14 }}>
                <AppLogo toolkit={c.toolkit} size={20} pad={3} />
                {SOURCE_NAME[c.toolkit]}
                <span style={{ flex: 1 }} />
                <span className="ab-mono ab-muted" style={{ fontSize: 11 }}>{syncLabel(c.lastSyncAt, c.status)}</span>
              </div>
            ))}
            <a href="/connections" className="ab-bracket" style={{ fontSize: 12, marginTop: 4, alignSelf: "flex-start" }}>
              + Add Slack
            </a>
            <div style={{ display: "flex", gap: 6, marginTop: 2 }}>
              <AppLogo toolkit="slack" size={22} pad={3} dashed />
              <AppLogo toolkit="linear" size={22} pad={3} dashed />
              <AppLogo toolkit="notion" size={22} pad={3} dashed />
            </div>
          </div>
          <div className="ab-side-field">
            <MiniField blocks={Math.max(0, (stats?.open ?? 7) * 3 + 1 - burnedNow)} />
            <span style={{ fontSize: 13, lineHeight: "18px" }}>Backlog field. Every item you burn removes a block.</span>
          </div>
          {userName !== undefined && (
            <form action="/logout" method="post" className="ab-muted" style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{demo ? "Demo user" : userName}</span>
              <button type="submit" className="ab-btn ab-btn-ghost ab-btn-sm">{demo ? "Exit demo" : "Sign out"}</button>
            </form>
          )}
        </aside>
        <main className="ab-main">{children}</main>
      </div>
    </div>
  );
}
