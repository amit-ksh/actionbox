import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode, AnchorHTMLAttributes, InputHTMLAttributes, Ref } from "react";

export type Toolkit = "gmail" | "github" | "googlecalendar" | "slack" | string;
export type PriorityName = "urgent" | "high" | "normal" | "low";

export const TOOLKIT_NAME: Record<string, string> = {
  gmail: "Gmail",
  github: "GitHub",
  googlecalendar: "Calendar",
  slack: "Slack",
  linear: "Linear",
  notion: "Notion",
  jira: "Jira",
  clickup: "ClickUp",
};

export const logoUrl = (toolkit: string) => `https://logos.composio.dev/api/${toolkit}`;

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* Button: raised, pressable. `go` (lime) once per view. */
type ButtonVariant = "default" | "primary" | "go" | "ghost" | "danger";
export function Button({
  variant = "default",
  size,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: "sm" }) {
  return (
    <button
      type="button"
      className={cx("ab-btn", variant !== "default" && `ab-btn-${variant}`, size === "sm" && "ab-btn-sm", className)}
      {...rest}
    />
  );
}

export function LinkButton({
  variant = "default",
  className,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: ButtonVariant }) {
  return <a className={cx("ab-btn", variant !== "default" && `ab-btn-${variant}`, className)} {...rest} />;
}

/* BracketLink: marketing only, `[ LABEL ]` in mono. */
export function BracketLink({ ink, className, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { ink?: boolean }) {
  return <a className={cx("ab-bracket", ink && "ab-bracket-ink", className)} {...rest} />;
}

/* NavBullet: `● Label` with a superscript count. */
export function NavBullets({ items }: { items: { label: string; href: string; count?: number; active?: boolean }[] }) {
  return (
    <nav className="ab-nav">
      {items.map((i) => (
        <a key={i.label} href={i.href} className={i.active ? "is-active" : undefined} aria-current={i.active ? "page" : undefined}>
          {i.label}
          {i.count != null && <sup>{i.count}</sup>}
        </a>
      ))}
    </nav>
  );
}

/* AppLogo: real logo from the Composio logo API, in a white tile with a 2px border. */
export function AppLogo({
  toolkit,
  size = 32,
  pad,
  dashed,
  bare,
  className,
}: {
  toolkit: Toolkit;
  size?: number;
  pad?: number;
  dashed?: boolean;
  bare?: boolean;
  className?: string;
}) {
  const p = pad ?? Math.round(size / 5);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={logoUrl(toolkit)}
      alt={TOOLKIT_NAME[toolkit] ?? toolkit}
      width={size}
      height={size}
      loading="lazy"
      className={bare ? className : cx("ab-logo", dashed && "ab-logo-dashed", className)}
      style={bare ? { width: size, height: size } : { width: size, height: size, padding: p, borderRadius: size >= 32 ? 8 : 6 }}
    />
  );
}

/* SourceChip: filter chip with real logo, name and count. */
export function SourceChip({
  toolkit,
  label,
  count,
  on,
  onClick,
}: {
  toolkit?: Toolkit;
  label: string;
  count?: number;
  on?: boolean;
  onClick?: () => void;
}) {
  return (
    <button type="button" className={cx("ab-chip", on && "is-on")} aria-pressed={on} onClick={onClick}>
      {toolkit && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl(toolkit)} alt="" />
      )}
      {label}
      {count != null && <span className="ab-count">{count}</span>}
    </button>
  );
}

/* PriorityPill: always carries the word. */
export function PriorityPill({ priority, large }: { priority: PriorityName | "done"; large?: boolean }) {
  return <span className={cx("ab-pill", `ab-pill-${priority}`, large && "ab-pill-lg")}>{priority}</span>;
}

/* FeedRow: 32px logo tile, title, sub, pill. */
export function FeedRow({
  toolkit,
  title,
  sub,
  priority,
  selected,
  onClick,
  burning,
  id,
}: {
  toolkit: Toolkit;
  title: string;
  sub: string;
  priority: PriorityName;
  selected?: boolean;
  onClick?: () => void;
  burning?: boolean;
  id?: string;
}) {
  return (
    <button
      type="button"
      id={id}
      className={cx("ab-feedrow", selected && "is-selected", burning && "ab-burning")}
      aria-current={selected ? "true" : undefined}
      onClick={onClick}
    >
      <AppLogo toolkit={toolkit} size={32} pad={6} />
      <span className="ab-feedrow-text">
        <span className="ab-feedrow-title">{title}</span>
        <span className="ab-feedrow-sub">{sub}</span>
      </span>
      <PriorityPill priority={priority} />
    </button>
  );
}

/* AskBar: raised input with `/` hint and violet-soft focus wash. */
export function AskBar({
  className,
  ref,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return (
    <label className={cx("ab-ask", className)}>
      <span className="ab-label">Ask</span>
      <input ref={ref} type="text" name="ask" aria-label="Ask Actionbox" {...rest} />
      <span className="ab-kbd">/</span>
    </label>
  );
}

/* AppTile: connection tile. Connected = violet with a lime logo box. */
export function AppTile({
  toolkit,
  name,
  status,
  meta,
  children,
}: {
  toolkit: Toolkit;
  name: string;
  status?: "connected" | "connecting" | "attention" | "off";
  meta?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={cx("ab-tile", status === "connected" && "is-connected")}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span className="ab-tile-logo">
          <AppLogo toolkit={toolkit} size={24} bare />
        </span>
        <span className="ab-tile-name">{name}</span>
      </div>
      {meta && <div className="ab-label">{meta}</div>}
      {children}
    </div>
  );
}

/* StatTile: big mono number. */
export function StatTile({ label, value, tone }: { label: string; value: ReactNode; tone?: "violet" | "lime" }) {
  return (
    <div className={cx("ab-stat", tone && `is-${tone}`)}>
      <span className="ab-label">{label}</span>
      <span className="ab-stat-num">{value}</span>
    </div>
  );
}

/* PixelField: seeded skyline of square blocks. */
export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export function PixelField({
  cols = 36,
  rows = 9,
  seed = 7,
  cell,
  className,
  build,
}: {
  cols?: number;
  rows?: number;
  seed?: number;
  cell?: number;
  className?: string;
  build?: boolean;
}) {
  const r = seeded(seed);
  const h: number[] = [];
  for (let c = 0; c < cols; c++) h.push(Math.max(1, Math.round(2 + (c / cols) * 4 + r() * 2.5)));
  const cells: { cls: string; x: number }[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const fromBottom = rows - y;
      let cls = "";
      if (fromBottom <= h[x]) cls = r() < 0.08 ? "" : "k";
      else if (fromBottom <= h[x] + 2 && r() < 0.3) cls = "k";
      else if (r() < 0.025) cls = "k";
      if (x === Math.round(cols * 0.8) && y === 2) cls = "l";
      if ((x === Math.round(cols * 0.22) && y === rows - 3) || (x === Math.round(cols * 0.58) && y === rows - 4)) cls = "v";
      cells.push({ cls, x });
    }
  }
  return (
    <div
      className={cx("ab-pixels", build && "ab-pixels-build", className)}
      style={{ ["--cols" as string]: cols, ...(cell ? { ["--cell" as string]: `${cell}px` } : {}) }}
      aria-hidden="true"
    >
      {cells.map((c, i) => (
        <i key={i} className={c.cls} style={build && c.cls ? { animationDelay: `${c.x * 30}ms` } : undefined} />
      ))}
    </div>
  );
}

/* Mini backlog field: shrinks as items burn. */
export function MiniField({ blocks }: { blocks: number }) {
  const r = seeded(5);
  const order = Array.from({ length: 40 }, (_, i) => ({ i, p: (3 - Math.floor(i / 10)) * 10 + r() * 14 })).sort((a, b) => a.p - b.p);
  const on = new Set(order.slice(0, Math.max(0, blocks)).map((o) => o.i));
  return (
    <div className="ab-minifield" aria-hidden="true">
      {Array.from({ length: 40 }, (_, j) => (
        <i key={j} className={on.has(j) ? (j === 35 ? "l" : "k") : undefined} />
      ))}
    </div>
  );
}

/* ActionCard shell: header / context well / interaction / action bar. */
export function ActionCardShell({
  toolkit,
  priority,
  due,
  title,
  why,
  children,
  actions,
  open = true,
  className,
}: {
  toolkit: Toolkit;
  priority?: PriorityName;
  due?: string;
  title: string;
  why?: string;
  children?: ReactNode;
  actions?: ReactNode;
  open?: boolean;
  className?: string;
}) {
  return (
    <article className={cx("ab-card", open && "is-open", className)}>
      <div className="ab-card-head">
        <div className="ab-card-meta">
          <span className="ab-src">
            <AppLogo toolkit={toolkit} size={18} bare />
            {TOOLKIT_NAME[toolkit] ?? toolkit}
          </span>
          {priority && <PriorityPill priority={priority} large />}
          <span className="ab-spacer" />
          {due && <span className="ab-mono">{due}</span>}
        </div>
        <h2 className="ab-card-title">{title}</h2>
        {why && <p className="ab-card-why">{why}</p>}
      </div>
      {children && <div className="ab-card-body">{children}</div>}
      {actions && <div className="ab-card-actions">{actions}</div>}
    </article>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="ab-logo-link" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/mark.svg" alt="" width={32} height={32} />
      <span className="ab-display" style={{ fontWeight: 600, fontSize: 20, letterSpacing: "-0.04em" }}>
        actionbox
      </span>
    </Link>
  );
}
