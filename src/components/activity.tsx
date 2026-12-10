"use client";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AppLogo } from "@/components/ui";
import { ErrorState } from "@/components/states";
import { api } from "@/lib/query";
import { buildHeatmap, cellLabel, dayKey, defaultDay, longDay, type ActivityResponse } from "@/lib/activity";
import { clock } from "@/lib/feed";

const DAYS = ["Mon", "", "Wed", "", "Fri", "", ""];

export function Activity() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["activity"], queryFn: () => api<ActivityResponse>("/api/activity") });
  const [now] = useState(() => new Date());
  const map = useMemo(() => buildHeatmap((data?.entries ?? []).map((e) => e.at), now), [data, now]);
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked ?? (data ? defaultDay(map) : null);
  const cells = useMemo(() => map.weeks.flat(), [map]);
  const refs = useRef(new Map<string, HTMLButtonElement>());

  const dayEntries = useMemo(
    () => (data && selected ? data.entries.filter((e) => dayKey(new Date(e.at)) === selected).sort((a, b) => a.at.localeCompare(b.at)) : []),
    [data, selected],
  );
  const selCell = cells.find((c) => c.key === selected);

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key];
    const i = cells.findIndex((c) => c.key === selected);
    if (step === undefined || i < 0) return;
    e.preventDefault();
    let j = i + step;
    while (j >= 0 && j < cells.length && cells[j].future) j += step > 0 ? 1 : -1;
    const next = cells[j];
    if (!next || next.future) return;
    setPicked(next.key);
    refs.current.get(next.key)?.focus();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div className="ab-stats">
        <div className="ab-stat is-violet">
          <span className="ab-label">Actions · last year</span>
          <span className="ab-stat-num" data-testid="activity-total">{data ? map.total : "–"}</span>
        </div>
        <div className="ab-stat">
          <span className="ab-label">Active days</span>
          <span className="ab-stat-num">{data ? map.activeDays : "–"}</span>
        </div>
        <div className="ab-stat">
          <span className="ab-label">Busiest day</span>
          <span className="ab-stat-num">{data ? map.max : "–"}</span>
        </div>
      </div>

      <section className="ab-card ab-heat-card" aria-labelledby="heat-title" aria-busy={isLoading}>
        <div className="ab-heat-head">
          <h2 id="heat-title" className="ab-label">Activity · 52 weeks</h2>
          <span className="ab-mono ab-muted" style={{ fontSize: 12 }}>{data ? `${map.total} total` : error ? "" : "Loading…"}</span>
        </div>
        {error && !data ? (
          <ErrorState message="Couldn't load your activity." onRetry={() => void refetch()} />
        ) : (
          <div className="ab-heat-scroll" ref={(el) => { if (el && data) el.scrollLeft = el.scrollWidth; }}>
            <div className="ab-heat" style={{ ["--weeks" as string]: map.weeks.length }}>
              <div className="ab-heat-months" aria-hidden="true">
                {map.months.map((m) => (
                  <span key={`${m.col}-${m.label}`} style={{ gridColumn: `${m.col + 1} / span 3` }}>{m.label}</span>
                ))}
              </div>
              <div className="ab-heat-days" aria-hidden="true">
                {DAYS.map((d, i) => <span key={i}>{d}</span>)}
              </div>
              <div className="ab-heat-grid" role="group" aria-label="Activity calendar. Use the arrow keys to move between days." onKeyDown={onKey}>
                {cells.map((c) =>
                  c.future ? (
                    <span key={c.key} className="ab-heat-cell is-future" aria-hidden="true" />
                  ) : (
                    <button
                      key={c.key}
                      ref={(el) => { if (el) refs.current.set(c.key, el); else refs.current.delete(c.key); }}
                      type="button"
                      className={`ab-heat-cell l${c.level}${c.key === selected ? " is-selected" : ""}`}
                      aria-label={cellLabel(c.count, c.date)}
                      aria-pressed={c.key === selected}
                      tabIndex={c.key === selected ? 0 : -1}
                      title={cellLabel(c.count, c.date)}
                      disabled={isLoading}
                      onClick={() => setPicked(c.key)}
                    />
                  ),
                )}
              </div>
            </div>
          </div>
        )}
        <div className="ab-heat-legend" aria-hidden="true">
          <span>less</span>
          {[0, 1, 2, 3, 4].map((l) => <i key={l} className={`ab-heat-cell l${l}`} />)}
          <span>more</span>
        </div>
      </section>

      <section className="ab-group" aria-live="polite">
        <span className="ab-label">{selCell ? `${longDay(selCell.date)} · ${dayEntries.length} action${dayEntries.length === 1 ? "" : "s"}` : data ? "Pick a day" : ""}</span>
        {isLoading && !data && [0, 1, 2].map((i) => <div key={i} className="ab-skeleton" style={{ height: 52, borderRadius: 10 }} aria-hidden="true" />)}
        {data && map.total === 0 && (
          <div className="ab-empty">No actions yet. Burn something in the inbox and it shows up here. <Link href="/inbox">Go to inbox</Link></div>
        )}
        {data && map.total > 0 && dayEntries.length === 0 && <div className="ab-empty">Nothing on this day. Burn something in the inbox and it shows up here.</div>}
        {dayEntries.length > 0 && (
          <ul className="ab-log">
            {dayEntries.map((e) => (
              <li key={e.id} className="ab-log-row">
                <span className="ab-mono ab-muted ab-log-time">{clock(e.at)}</span>
                {e.toolkit ? <AppLogo toolkit={e.toolkit} size={28} pad={5} /> : <span className="ab-log-nologo" aria-hidden="true" />}
                <span className="ab-log-text">
                  <span className="ab-log-action">{e.label}</span>
                  {e.title && <span className="ab-log-title">{e.title}</span>}
                </span>
                <span className={`ab-pill ${e.ok ? "ab-pill-normal" : "ab-pill-urgent"}`}>{e.ok ? "ok" : "failed"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
