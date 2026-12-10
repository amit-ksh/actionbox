"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AppLogo, Logo, MiniField } from "@/components/ui";
import { ThemeToggle } from "@/components/theme-toggle";
import { MenuButton, useMenuPanel } from "@/components/menu";
import { useFeed } from "@/lib/query";
import { SOURCE_NAME } from "@/lib/feed";

function syncLabel(iso: string | null, status: string) {
  if (status === "initiated") return "…";
  if (status === "failed" || status === "expired") return "FIX";
  if (status !== "active") return "OFF";
  if (!iso) return "NEW";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  return m < 2 ? "LIVE" : m < 60 ? `${m}M` : `${Math.round(m / 60)}H`;
}

/** Connected apps shown in the sidebar before "+N more". */
const SIDE_APPS = 5;

export function AppShell({ children, demo, userName }: { children: ReactNode; demo: boolean; userName?: string | null }) {
  const path = usePathname();
  const view = useSearchParams().get("view");
  const { data } = useFeed();
  const stats = data?.stats;
  const core = (data?.connections ?? []).filter((c) => c.status !== "none");
  const extra = (data?.apps ?? []).filter((a) => a.status !== "none");
  const side = [
    ...core.map((c) => ({ toolkit: c.toolkit, name: SOURCE_NAME[c.toolkit], meta: syncLabel(c.lastSyncAt, c.status) })),
    ...extra.map((a) => ({ toolkit: a.toolkit, name: a.name, meta: a.status === "active" ? "ON" : syncLabel(null, a.status) })),
  ];
  const burnedNow = data ? data.burned.length : 0;
  // Mobile (≤ 860px): the sidebar is a drawer behind the hamburger in the mobile header.
  const [menu, setMenu] = useState(false);
  const [drawerTop, setDrawerTop] = useState(0);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);
  const closeMenu = useCallback(() => setMenu(false), []);
  useMenuPanel(menu, closeMenu, drawer, menuBtn);
  useEffect(() => {
    const mq = matchMedia("(min-width: 861px)");
    const on = () => { if (mq.matches) setMenu(false); };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const nav = [
    { href: "/inbox", label: "Inbox", count: stats?.open, active: path === "/inbox" && !view },
    { href: "/inbox?view=snoozed", label: "Snoozed", count: stats?.snoozed, active: path === "/inbox" && view === "snoozed" },
    { href: "/inbox?view=burned", label: "Burned", count: stats?.burned, active: path === "/inbox" && view === "burned" },
    { href: "/activity", label: "Activity", active: path === "/activity" },
    { href: "/connections", label: "Connections", active: path === "/connections" || path === "/onboarding" },
  ];
  return (
    <div className={`ab-app${demo ? " is-demo" : ""}`} style={{ ["--drawer-top" as string]: `${drawerTop}px` }}>
      {demo && (
        <div className="ab-banner" role="note">
          Demo: actions are simulated <Link href="/login?mode=signup">Use your own apps ↗</Link>
        </div>
      )}
      <header className="ab-mhead">
        <MenuButton ref={menuBtn} open={menu} controls="ab-drawer" onClick={() => {
          // The drawer opens below the mobile header, so the button stays visible and toggles it closed.
          if (!menu) setDrawerTop(Math.max(0, Math.round(menuBtn.current?.closest("header")?.getBoundingClientRect().bottom ?? 0)));
          setMenu((m) => !m);
        }} />
        <Logo href="/" />
        <ThemeToggle />
      </header>
      {menu && <div className="ab-drawer-backdrop" aria-hidden="true" />}
      <div className="ab-app-grid">
        <aside id="ab-drawer" ref={drawer} className={`ab-sidebar${menu ? " is-open" : ""}`} aria-label="Menu">
          <div className="ab-side-head">
            <Logo href="/" />
            <ThemeToggle />
          </div>
          <nav className="ab-sidenav" aria-label="App">
            {nav.map((n) => (
              <Link key={n.label} href={n.href} className={n.active ? "is-active" : undefined} aria-current={n.active ? "page" : undefined} onClick={closeMenu}>
                ● {n.label}
                {n.count != null && <span className="ab-count-n">{n.count}</span>}
              </Link>
            ))}
          </nav>
          <div className="ab-side-apps">
            <span className="ab-label ab-muted">Connected</span>
            {side.length === 0 && <span className="ab-muted" style={{ fontSize: 13 }}>No apps yet.</span>}
            {side.slice(0, SIDE_APPS).map((c) => (
              <div key={c.toolkit} className="ab-side-app">
                <AppLogo toolkit={c.toolkit} size={20} pad={3} />
                <span className="ab-side-app-name">{c.name}</span>
                <span className="ab-mono ab-muted" style={{ fontSize: 11 }}>{c.meta}</span>
              </div>
            ))}
            {side.length > SIDE_APPS && (
              <Link href="/connections" className="ab-mono ab-muted" style={{ fontSize: 12 }} onClick={closeMenu}>+{side.length - SIDE_APPS} more</Link>
            )}
            <Link href="/connections" className="ab-bracket" style={{ fontSize: 12, marginTop: 4, alignSelf: "flex-start" }} onClick={closeMenu}>
              + Add an app
            </Link>
            <div className="ab-side-suggest">
              <AppLogo toolkit="slack" size={22} pad={3} dashed />
              <AppLogo toolkit="linear" size={22} pad={3} dashed />
              <AppLogo toolkit="notion" size={22} pad={3} dashed />
            </div>
          </div>
          <div className="ab-side-foot">
            <div className="ab-side-field">
              <MiniField blocks={Math.max(0, (stats?.open ?? 7) * 3 + 1 - burnedNow)} />
              <span style={{ fontSize: 13, lineHeight: "18px" }}>Backlog field. Every item you burn removes a block.</span>
            </div>
            {userName !== undefined && (
              <form action="/logout" method="post" className="ab-muted ab-side-user">
                <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{demo ? "Demo user" : userName}</span>
                <button type="submit" className="ab-btn ab-btn-ghost ab-btn-sm">{demo ? "Exit demo" : "Sign out"}</button>
              </form>
            )}
          </div>
        </aside>
        <main className="ab-main">{children}</main>
      </div>
    </div>
  );
}
