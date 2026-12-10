"use client";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { ThemeToggle } from "@/components/theme-toggle";
import { MenuButton, useMenuPanel } from "@/components/menu";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#cards", label: "Action cards" },
  { href: "#apps", label: "Integrations" },
  { href: "#pricing", label: "Pricing" },
];

const motionOk = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Scrolls to an in-page section (smoothly only when motion is allowed) and moves focus there. */
function goTo(hash: string) {
  const el = document.getElementById(hash.slice(1));
  if (!el) return;
  el.scrollIntoView({ behavior: motionOk() ? "smooth" : "auto", block: "start" });
  history.replaceState(null, "", hash);
  if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
}

/** Landing hamburger menu (below 860px): portals the button and the panel into [data-menu-slot] of the static top bar. */
export function LandingMenu() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [top, setTop] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useMenuPanel(open, close, panel, btn);

  useEffect(() => {
    // The slot is part of the server-rendered markup, so it exists once the page has hydrated.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSlot(document.querySelector<HTMLElement>("[data-menu-slot]"));
    // Desktop nav anchors: same scroll behaviour as the menu links (smooth only when motion is allowed).
    const nav = document.querySelector<HTMLElement>(".ab-landing .l-nav");
    const onNav = (e: Event) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!a) return;
      e.preventDefault();
      goTo(a.getAttribute("href")!);
    };
    nav?.addEventListener("click", onNav);
    // Close the panel when the layout switches to desktop.
    const mq = matchMedia("(min-width: 861px)");
    const onMq = () => { if (mq.matches) setOpen(false); };
    mq.addEventListener("change", onMq);
    return () => { nav?.removeEventListener("click", onNav); mq.removeEventListener("change", onMq); };
  }, []);

  const onLink = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setOpen(false);
    // Wait for the scroll lock to lift before scrolling.
    requestAnimationFrame(() => requestAnimationFrame(() => goTo(href)));
  };

  if (!slot) return null;
  return createPortal(
    <>
      <MenuButton
        ref={btn}
        open={open}
        controls="l-menu"
        onClick={() => {
          if (!open) setTop(Math.round((btn.current?.closest("header") ?? btn.current)!.getBoundingClientRect().bottom));
          setOpen((o) => !o);
        }}
      />
      {open && <div className="l-menu-backdrop" aria-hidden="true" style={{ top }} />}
      <div id="l-menu" ref={panel} className="l-menu" hidden={!open} style={{ top }}>
        <nav aria-label="Sections">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="l-menu-link" onClick={(e) => onLink(e, l.href)}>● {l.label}</a>
          ))}
        </nav>
        <div className="l-menu-row">
          <span>Theme</span>
          <ThemeToggle />
        </div>
        <a href="/inbox" className="brk l-menu-open" onClick={() => setOpen(false)}>OPEN THE APP ↗</a>
      </div>
    </>,
    slot,
  );
}
