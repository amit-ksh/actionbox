"use client";
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useTheme } from "@/components/theme-toggle";
import { clearPersistedCaches } from "@/app/providers";
import { initials } from "@/lib/auth-flow";

const ITEMS = '[role="menuitem"], [role="menuitemcheckbox"]';

/**
 * Account button at the foot of the sidebar (and the mobile drawer) with a menu that opens above it
 * (WAI-ARIA menu button: aria-haspopup, aria-expanded; arrow keys, Home/End, Escape, Tab and outside click close;
 * focus moves into the menu and back to the button).
 */
export function AccountMenu({ demo, name, email, onNavigate }: { demo: boolean; name?: string | null; email?: string | null; onNavigate?: () => void }) {
  const [open, setOpen] = useState(false);
  const [focusLast, setFocusLast] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const restore = useRef(true);
  const id = useId();
  const qc = useQueryClient();
  const [theme, toggleTheme] = useTheme();
  const dark = theme === "dark";
  const shownName = demo ? "Demo user" : name || email || "You";
  const shownEmail = demo ? "Simulated actions" : email ?? "";
  const avatar = demo ? "DU" : initials(name, email);

  const close = useCallback((focusButton = true) => {
    restore.current = focusButton;
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const p = pop.current;
    const b = btn.current;
    const items = () => [...(p?.querySelectorAll<HTMLElement>(ITEMS) ?? [])];
    const list = items();
    (focusLast ? list[list.length - 1] : list[0])?.focus();
    restore.current = true;
    const onKey = (e: KeyboardEvent) => {
      if (!p?.contains(e.target as Node)) return;
      const all = items();
      const i = all.indexOf(document.activeElement as HTMLElement);
      // Keep page shortcuts (inbox j/k/e/s, the drawer's own Escape/Tab) from acting while the menu has focus.
      e.stopPropagation();
      if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); close(true); }
      else if (e.key === "ArrowDown") { e.preventDefault(); all[(i + 1) % all.length]?.focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); all[(i - 1 + all.length) % all.length]?.focus(); }
      else if (e.key === "Home") { e.preventDefault(); all[0]?.focus(); }
      else if (e.key === "End") { e.preventDefault(); all[all.length - 1]?.focus(); }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (p?.contains(t) || b?.contains(t)) return;
      close(false);
    };
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown);
      const a = document.activeElement;
      if (restore.current || !a || a === document.body || p?.contains(a)) b?.focus({ preventScroll: true });
    };
  }, [open, focusLast, close]);

  const onButtonKey = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      setFocusLast(e.key === "ArrowUp");
      setOpen(true);
    }
  };

  const leave = async (e: ReactMouseEvent) => {
    e.preventDefault();
    const f = form.current;
    qc.clear();
    await clearPersistedCaches();
    f?.submit(); // POST /logout: ends the session (or the demo) and redirects
  };

  const go = () => { close(false); onNavigate?.(); };

  return (
    <div className="ab-acct">
      {/* Outside the menu so the menu holds only menu items; works without JavaScript too. */}
      <form ref={form} id={`${id}-out`} action="/logout" method="post" hidden />
      {open && (
        <div ref={pop} id={`${id}-menu`} className="ab-acct-pop" data-ab-submenu="">
          <div className="ab-acct-id">
            <span className="ab-acct-name">{shownName}</span>
            {shownEmail && <span className="ab-acct-email ab-muted">{shownEmail}</span>}
          </div>
          <div role="menu" aria-label="Account" className="ab-acct-items">
            <Link role="menuitem" tabIndex={-1} href="/connections" className="ab-acct-item" onClick={go}>Connections</Link>
            <Link role="menuitem" tabIndex={-1} href="/activity" className="ab-acct-item" onClick={go}>Activity</Link>
            <Link role="menuitem" tabIndex={-1} href="/billing" className="ab-acct-item" onClick={go}>Plan &amp; billing</Link>
            <button type="button" role="menuitemcheckbox" aria-checked={dark} tabIndex={-1} className="ab-acct-item" onClick={toggleTheme}>
              <span>Dark mode</span>
              <span className={`ab-acct-switch${dark ? " is-on" : ""}`} aria-hidden="true" />
            </button>
            <button type="submit" form={`${id}-out`} role="menuitem" tabIndex={-1} className="ab-acct-item ab-acct-out" onClick={leave}>
              {demo ? "Exit demo" : "Sign out"}
            </button>
          </div>
        </div>
      )}
      <button
        ref={btn}
        type="button"
        className="ab-acct-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? `${id}-menu` : undefined}
        aria-label={`Account: ${shownName}`}
        onClick={() => { if (open) close(true); else { setFocusLast(false); setOpen(true); } }}
        onKeyDown={onButtonKey}
      >
        <span className="ab-acct-avatar" aria-hidden="true">{avatar}</span>
        <span className="ab-acct-text">
          <span className="ab-acct-name">{shownName}</span>
          {shownEmail && <span className="ab-acct-email ab-muted">{shownEmail}</span>}
        </span>
        <svg className="ab-acct-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" aria-hidden="true">
          <path d="M6 15l6-6 6 6" />
        </svg>
      </button>
    </div>
  );
}
