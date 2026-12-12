/* eslint-disable react-hooks/rules-of-hooks -- OpenUI's defineComponent renders component as a React component (doc 08 pattern). */
import { useEffect, useState } from "react";
import { defineComponent, useStateField, useTriggerAction, useIsStreaming } from "@openuidev/react-lang";
import * as D from "./defs";
import { AppLogo, PriorityPill, TOOLKIT_NAME } from "@/components/ui";
import { snoozePresets } from "@/lib/feed";

// Styled with the design-system classes (src/app/components.css). Key order = positional order (see defs.ts).

/* ---------- layout ---------- */
export const CardHeader = defineComponent({
  ...D.CardHeader,
  component: ({ props }) => (
    <div className="ab-card-head">
      <div className="ab-card-meta">
        <span className="ab-src">
          <AppLogo toolkit={props.source} size={18} bare />
          {TOOLKIT_NAME[props.source] ?? props.source}
        </span>
        {props.priority && <PriorityPill priority={props.priority} large />}
        <span className="ab-spacer" />
        {props.due && <span className="ab-mono">{props.due}</span>}
      </div>
      <h2 className="ab-card-title">{props.title}</h2>
      {props.why && <p className="ab-card-why">{props.why}</p>}
    </div>
  ),
});

export const Card = defineComponent({
  ...D.Card,
  component: ({ props, renderNode }) => (
    <article className="ab-card is-open ab-stream">
      {renderNode(props.header)}
      <div className="ab-card-body ab-stream">{renderNode(props.body)}</div>
      {renderNode(props.actions)}
    </article>
  ),
});

export const Section = defineComponent({
  ...D.Section,
  component: ({ props, renderNode }) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }} className="ab-stream">
      {props.title && <span className="ab-label ab-muted">{props.title}</span>}
      {renderNode(props.children)}
    </div>
  ),
});

export const Row = defineComponent({
  ...D.Row,
  component: ({ props, renderNode }) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: props.gap ?? 10, alignItems: "center" }}>{renderNode(props.children)}</div>
  ),
});

export const Callout = defineComponent({
  ...D.Callout,
  component: ({ props }) => (
    <div className={`ab-callout${props.tone === "warn" ? " ab-callout-warn" : props.tone === "info" ? " ab-callout-info" : ""}`}>{props.text}</div>
  ),
});

/* ---------- email ---------- */
export const EmailThreadPreview = defineComponent({
  ...D.EmailThreadPreview,
  component: ({ props }) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {(props.messages ?? []).slice(-3).map((m, i) => (
        <div key={i} className="ab-well">
          <b>{m.from}</b> <span className="ab-mono ab-muted" style={{ fontSize: 12 }}>{m.at}</span>
          <br />
          {m.snippet}
        </div>
      ))}
    </div>
  ),
});

export const DraftEditor = defineComponent({
  ...D.DraftEditor,
  component: ({ props }) => {
    const field = useStateField(props.name, props.value);
    return (
      <label className="ab-field">
        {props.label ?? "AI draft, edit before sending"}
        <textarea className="ab-textarea" name={props.name} style={{ minHeight: 84 }} value={String(field.value ?? "")} onChange={(e) => field.setValue(e.target.value)} />
      </label>
    );
  },
});

export const ToneChips = defineComponent({
  ...D.ToneChips,
  component: ({ props }) => {
    const tone = useStateField("tone", props.tone);
    const draft = useStateField("draft", props.draft);
    return (
      <div className="ab-tones" role="group" aria-label="Tone">
        {(props.options ?? []).map((o) => {
          const on = tone.value === o.label;
          return (
            <button key={o.label} type="button" className={`ab-tone${on ? " is-on" : ""}`} aria-pressed={on}
              onClick={() => { tone.setValue(o.label); draft.setValue(o.text); }}>
              {o.label}
            </button>
          );
        })}
      </div>
    );
  },
});

/* ---------- github ---------- */
export const PRSummary = defineComponent({
  ...D.PRSummary,
  component: ({ props }) => (
    <div className="ab-well ab-diff">
      {props.repo} #{props.number} by @{props.author} · <span className="ab-plus">+{props.additions}</span>{" "}
      <span className="ab-minus">−{props.deletions}</span>
      <br />
      <span className="ab-muted">checks {props.checks}</span>
    </div>
  ),
});

export const ChecksList = defineComponent({
  ...D.ChecksList,
  component: ({ props }) => (
    <div className="ab-mono" style={{ fontSize: 13 }}>
      {(props.items ?? []).map((c, i) => (
        <span key={i} style={{ marginRight: 12, color: c.status === "failing" ? "var(--urgent)" : undefined }}>
          {c.status === "passing" ? "✓" : c.status === "failing" ? "✗" : "…"} {c.name}
        </span>
      ))}
    </div>
  ),
});

export const FileList = defineComponent({
  ...D.FileList,
  component: ({ props }) => (
    <div className="ab-filelist">
      {(props.files ?? []).slice(0, 5).map((f, i) => (
        <div key={i}>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{f.path}</span>
          <span>+{f.additions} −{f.deletions}</span>
        </div>
      ))}
    </div>
  ),
});

export const ReviewBox = defineComponent({
  ...D.ReviewBox,
  component: ({ props }) => {
    const field = useStateField(props.name, props.value);
    return (
      <label className="ab-field">
        {props.label ?? "Review comment (optional)"}
        <textarea className="ab-textarea" name={props.name} style={{ minHeight: 64 }} value={String(field.value ?? "")} onChange={(e) => field.setValue(e.target.value)} />
      </label>
    );
  },
});

export const IssueCard = defineComponent({
  ...D.IssueCard,
  component: ({ props }) => (
    <div className="ab-well">
      {props.repo} #{props.number}
      {(props.labels ?? []).length > 0 && <> · labels </>}
      {(props.labels ?? []).map((l) => (
        <span key={l} className="ab-tag" style={{ marginRight: 4 }}>{l}</span>
      ))}
      <br />
      {props.body}
    </div>
  ),
});

/* ---------- calendar ---------- */
function fmtTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}
function fmtDay(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

export const EventCard = defineComponent({
  ...D.EventCard,
  component: ({ props }) => (
    <div className="ab-well" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <b>{props.title}</b>
      <span className="ab-mono" style={{ fontSize: 13 }}>{fmtDay(props.start)} · {fmtTime(props.start)}–{fmtTime(props.end)}</span>
      <span className="ab-muted" style={{ fontSize: 13 }}>
        {props.organizer} · {(props.attendees ?? []).length} guests{props.location ? ` · ${props.location}` : ""}
      </span>
    </div>
  ),
});

export const ConflictTimeline = defineComponent({
  ...D.ConflictTimeline,
  component: ({ props }) => {
    const evs = props.events ?? [];
    const starts = evs.map((e) => Date.parse(e.start)).filter((n) => !Number.isNaN(n));
    const ends = evs.map((e) => Date.parse(e.end)).filter((n) => !Number.isNaN(n));
    const t0 = starts.length ? Math.min(...starts) - 3600_000 : 0;
    const t1 = ends.length ? Math.max(...ends) + 3600_000 : 1;
    const span = Math.max(1, t1 - t0);
    const ticks = Array.from({ length: 4 }, (_, i) => new Date(t0 + (span * i) / 4).toISOString());
    return (
      <div className="ab-well" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>
        <div className="ab-mono ab-muted" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", fontSize: 11 }}>
          {ticks.map((t) => <span key={t}>{fmtTime(t)}</span>)}
        </div>
        <div style={{ position: "relative", height: 38 * Math.max(1, evs.length) - 4 }}>
          {evs.map((e, i) => {
            const left = ((Date.parse(e.start) - t0) / span) * 100;
            const width = ((Date.parse(e.end) - Date.parse(e.start)) / span) * 100;
            return (
              <div key={i} style={{
                position: "absolute", left: `${left}%`, width: `${Math.max(width, 8)}%`, top: i * 38, height: 30, boxSizing: "border-box",
                background: e.keep === false ? "var(--surface)" : "var(--violet)", color: e.keep === false ? "var(--ink)" : "var(--on-violet)",
                border: `2px solid ${e.keep === false ? "var(--urgent)" : "var(--line)"}`, borderRadius: 6, fontSize: 12, fontWeight: 600,
                padding: "4px 8px", overflow: "hidden", whiteSpace: "nowrap",
              }}>{e.title}</div>
            );
          })}
        </div>
      </div>
    );
  },
});

export const SlotPicker = defineComponent({
  ...D.SlotPicker,
  component: ({ props }) => {
    const start = useStateField(props.name, props.value);
    const end = useStateField(`${props.name}End`, props.end);
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span className="ab-muted" style={{ fontSize: 13 }}>{props.label ?? "Free slots for everyone"}</span>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {(props.slots ?? []).map((s) => {
            const on = start.value === s.start;
            return (
              <button key={s.start} type="button" className={`ab-slot${on ? " is-on" : ""}`} aria-pressed={on}
                onClick={() => { start.setValue(s.start); end.setValue(s.end); }}>
                {s.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  },
});

/* ---------- actions ---------- */
// A library action fired from code must be an action plan step (the legacy {type, params} form is ignored for library names).
const custom = (name: string, params: Record<string, unknown>) => ({ steps: [{ type: "custom_action", name, params }] }) as never;

export const ActionButton = defineComponent({
  ...D.ActionButton,
  component: ({ props }) => {
    const trigger = useTriggerAction();
    const streaming = useIsStreaming();
    const [asking, setAsking] = useState(false);
    // Pending: spinner + disabled from the tap until the card burns (success) or re-mounts after a rollback (failure).
    const [pending, setPending] = useState(false);
    const counted = useStateField("count", props.count);
    useEffect(() => {
      // The composer keeps its card on screen when a send fails or a field is invalid: it fires this to re-enable.
      const settle = () => setPending(false);
      window.addEventListener("ab:action-settled", settle);
      return () => window.removeEventListener("ab:action-settled", settle);
    }, []);
    useEffect(() => {
      if (!pending) return;
      const t = setTimeout(() => setPending(false), 15_000); // safety net if the card stays on screen
      return () => clearTimeout(t);
    }, [pending]);
    const fire = () => { setPending(true); trigger(props.label, undefined, props.action as never); };
    const v = props.variant === "secondary" || !props.variant ? "" : ` ab-btn-${props.variant}`;
    const question = props.count === undefined || !props.confirm ? props.confirm : confirmText(props.confirm, countOf(counted.value));
    if (asking) {
      return (
        <span style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: 8 }} role="group" aria-label="Confirm">
          <span style={{ fontSize: 14 }}>{question}</span>
          <button type="button" className={`ab-btn${v}`} autoFocus onClick={() => { setAsking(false); fire(); }}>
            Yes, {props.label.toLowerCase()}
          </button>
          <button type="button" className="ab-btn ab-btn-ghost ab-btn-sm" onClick={() => setAsking(false)}>Cancel</button>
        </span>
      );
    }
    return (
      <button type="button" className={`ab-btn${v}`} disabled={streaming || pending} aria-busy={pending || undefined} data-primary={props.variant === "go" || props.variant === "primary" ? "1" : undefined}
        onClick={() => (question ? setAsking(true) : fire())}>
        {pending && <span className="ab-spin" aria-hidden="true" />}
        {props.label}
      </button>
    );
  },
});

/** Distinct non-empty entries of a comma-separated value. */
function countOf(v: unknown) {
  return new Set(String(v ?? "").split(/[,;\n]+/).map((s) => s.trim().toLowerCase()).filter(Boolean)).size;
}
/** "Send to {n}?" -> "Send to 2 people?"; "[ and invite {n}]" is dropped when n is 0. */
export function confirmText(template: string, n: number) {
  const who = `${n} ${n === 1 ? "person" : "people"}`;
  return template.replace(/\[([^\]]*)\]/g, (_, part: string) => (n > 0 ? part : "")).replace(/\{n\}/g, who);
}

export const ActionBar = defineComponent({
  ...D.ActionBar,
  component: ({ props, renderNode }) => {
    const trigger = useTriggerAction();
    const [snoozing, setSnoozing] = useState(false);
    const name = TOOLKIT_NAME[props.source ?? ""] ?? (props.sourceUrl.includes("github") ? "GitHub" : props.sourceUrl.includes("calendar") ? "Calendar" : "Gmail");
    return (
      <div className="ab-card-actions">
        {renderNode(props.primary)}
        {renderNode(props.secondary ?? [])}
        <span className="ab-spacer" />
        {snoozing ? (
          <span style={{ display: "inline-flex", flexWrap: "wrap", gap: 6 }} role="group" aria-label="Snooze until">
            {snoozePresets().map((p) => (
              <button key={p.label} type="button" className="ab-btn ab-btn-sm" onClick={() => { setSnoozing(false); trigger(`Snooze ${p.label}`, undefined, custom("Snooze", { itemId: props.itemId, until: p.until })); }}>
                {p.label}
              </button>
            ))}
            <button type="button" className="ab-btn ab-btn-ghost ab-btn-sm" onClick={() => setSnoozing(false)}>Cancel</button>
          </span>
        ) : (
          <>
            <button type="button" className="ab-btn ab-btn-sm" data-snooze="1" onClick={() => setSnoozing(true)}>Snooze</button>
            <button type="button" className="ab-btn ab-btn-ghost ab-btn-sm" data-dismiss="1" onClick={() => trigger("Dismiss", undefined, custom("Dismiss", { itemId: props.itemId }))}>Dismiss</button>
          </>
        )}
        <a href={props.sourceUrl} target="_blank" rel="noreferrer" style={{ fontSize: 14, textDecoration: "none" }}>Open in {name} ↗</a>
      </div>
    );
  },
});

/* ---------- Ask answers ---------- */
export const AnswerScreen = defineComponent({
  ...D.AnswerScreen,
  component: ({ props, renderNode }) => (
    <article className="ab-card is-open ab-stream" style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
      <h2 className="ab-card-title">{props.title}</h2>
      {renderNode(props.children)}
    </article>
  ),
});

export const MetricRow = defineComponent({
  ...D.MetricRow,
  component: ({ props }) => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
      {(props.metrics ?? []).map((m, i) => (
        <div key={i} className={`ab-stat${m.tone === "violet" ? " is-violet" : m.tone === "lime" ? " is-lime" : ""}`}>
          <span className="ab-label">{m.label}</span>
          <span className="ab-stat-num" style={{ fontSize: 32 }}>{m.value}</span>
        </div>
      ))}
    </div>
  ),
});

export const ItemTable = defineComponent({
  ...D.ItemTable,
  component: ({ props }) => {
    const trigger = useTriggerAction();
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {props.title && <span className="ab-label ab-muted">{props.title}</span>}
        {(props.rows ?? []).map((r) => (
          <button key={r.itemId} type="button" className="ab-feedrow" onClick={() => trigger(`Open ${r.title}`, undefined, custom("OpenItem", { itemId: r.itemId }))}>
            <AppLogo toolkit={r.source} size={32} pad={6} />
            <span className="ab-feedrow-text">
              <span className="ab-feedrow-title">{r.title}</span>
              {r.sub && <span className="ab-feedrow-sub">{r.sub}</span>}
            </span>
            {r.priority ? <PriorityPill priority={r.priority} /> : <span />}
          </button>
        ))}
      </div>
    );
  },
});

export const MiniBarChart = defineComponent({
  ...D.MiniBarChart,
  component: ({ props }) => {
    const bars = props.bars ?? [];
    const max = Math.max(1, ...bars.map((b) => b.value));
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {props.title && <span className="ab-label ab-muted">{props.title}</span>}
        {bars.map((b, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "120px 1fr 40px", gap: 10, alignItems: "center", fontSize: 13 }}>
            <span>{b.label}</span>
            <span style={{ height: 18, border: "2px solid var(--line)", borderRadius: 3, background: "var(--surface)" }}>
              <span style={{ display: "block", height: "100%", width: `${(b.value / max) * 100}%`, background: "var(--violet)" }} />
            </span>
            <span className="ab-mono">{b.value}</span>
          </div>
        ))}
      </div>
    );
  },
});

export const CardGroup = defineComponent({
  ...D.CardGroup,
  component: ({ props, renderNode }) => (
    <section style={{ border: "2px solid var(--line)", borderRadius: 10, padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
      {props.title && <span className="ab-label">{props.title}</span>}
      {renderNode(props.children)}
    </section>
  ),
});

export const components = [
  Card, CardHeader, Section, Row, Callout,
  EmailThreadPreview, DraftEditor, ToneChips,
  PRSummary, ChecksList, FileList, ReviewBox, IssueCard,
  EventCard, ConflictTimeline, SlotPicker,
  ActionBar, ActionButton,
  AnswerScreen, MetricRow, ItemTable, MiniBarChart, CardGroup,
];
