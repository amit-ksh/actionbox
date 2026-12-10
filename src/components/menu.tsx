"use client";
import { useEffect, type ButtonHTMLAttributes, type RefObject } from "react";

/** Square hamburger button (2px ink border, radius 6, same look as the theme toggle). */
export function MenuButton({ open, controls, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { open: boolean; controls: string; ref?: RefObject<HTMLButtonElement | null> }) {
  return (
    <button
      type="button"
      className={`ab-iconbtn ab-menubtn${className ? ` ${className}` : ""}`}
      aria-expanded={open}
      aria-controls={controls}
      aria-label={open ? "Close menu" : "Open menu"}
      {...rest}
    >
      {open ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" aria-hidden="true">
          <path d="M5 5l14 14M19 5 5 19" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="square" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      )}
    </button>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Behaviour of an open menu panel: focus moves into the panel, Tab is trapped inside it (and the toggle button),
 * Escape and a tap outside close it, body scroll is locked, and focus returns to the toggle button on close.
 */
export function useMenuPanel(open: boolean, close: () => void, panel: RefObject<HTMLElement | null>, button: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const p = panel.current;
    const btn = button.current;
    const items = () => [...(p?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter((el) => el.offsetParent !== null || el === document.activeElement);
    items()[0]?.focus();
    document.documentElement.classList.add("ab-scroll-lock");
    const onKey = (e: KeyboardEvent) => {
      // A menu nested in the panel (the account menu) handles its own Escape and Tab first.
      if ((e.target as Element | null)?.closest?.("[data-ab-submenu]")) return;
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.key !== "Tab") return;
      const list = [...(btn ? [btn] : []), ...items()];
      if (!list.length) return;
      const i = list.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : (i === list.length - 1 ? 0 : i + 1);
      e.preventDefault();
      list[next].focus();
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (p?.contains(t) || btn?.contains(t)) return;
      close();
    };
    // Capture on window: runs before page-level key handlers (and dev overlays) that may stop propagation.
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown);
      document.documentElement.classList.remove("ab-scroll-lock");
      // Return focus to the toggle, unless the user already moved it somewhere outside the panel (e.g. a link target).
      if (!document.activeElement || document.activeElement === document.body || p?.contains(document.activeElement)) btn?.focus({ preventScroll: true });
    };
  }, [open, close, panel, button]);
}
