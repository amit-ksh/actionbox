"use client";
import "./composer.css";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/query";
import { AppLogo, logoUrl } from "@/components/ui";
import { activeMention, COMPOSE_HINTS, filterApps, insertMention, isComposeApp, spokenMentions } from "@/lib/compose";
import type { AppConnection, ConnectionInfo, ComposeApp } from "@/lib/schemas";
import { prettySlug } from "@/lib/toolkits";
import { SOURCE_NAME } from "@/lib/feed";
import { MAX_SECONDS, useRecorder, type SpeechLang } from "./use-recorder";

type ConnectionsResponse = { connections: ConnectionInfo[]; apps: AppConnection[]; demo: boolean };
export type MentionApp = { toolkit: string; name: string };

export const nameOf = (slug: string, fallback?: string) => COMPOSE_HINTS[slug as ComposeApp]?.name ?? SOURCE_NAME[slug as keyof typeof SOURCE_NAME] ?? fallback ?? prettySlug(slug);

/** The user's connected apps (core + extra), for the @ picker. Shares the Connections page's query. */
export function useConnectedApps(initial?: ConnectionsResponse) {
  const { data } = useQuery({ queryKey: ["connections"], queryFn: () => api<ConnectionsResponse>("/api/connections"), staleTime: 60_000, initialData: initial, initialDataUpdatedAt: 0 });
  return useMemo<MentionApp[]>(() => {
    if (!data) return [];
    const core = data.connections.filter((c) => c.status === "active").map((c) => ({ toolkit: c.toolkit as string, name: nameOf(c.toolkit) }));
    const extra = data.apps.filter((a) => a.status === "active").map((a) => ({ toolkit: a.toolkit, name: nameOf(a.toolkit, a.name) }));
    // Apps with composer actions first, then the rest in connection order.
    return [...core, ...extra].sort((a, b) => Number(isComposeApp(b.toolkit)) - Number(isComposeApp(a.toolkit)));
  }, [data]);
}

const LANG_KEY = "ab-stt-lang";
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/* ---------- the Do bar ---------- */

/** The Do bar's input id, so the inbox can focus it with the C shortcut. */
export const DO_INPUT_ID = "ab-do-input";

export function DoBar({ apps, onSubmit, disabled }: { apps: MentionApp[]; onSubmit: (text: string) => void; disabled?: boolean }) {
  const [text, setText] = useState("");
  const [caret, setCaret] = useState(0);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [lang, setLang] = useState<SpeechLang>("en-US");
  const own = useRef<HTMLInputElement | null>(null);
  const listId = useId();
  const hintId = useId();
  const statusId = useId();

  useEffect(() => {
    const saved = localStorage.getItem(LANG_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the saved choice after hydration
    if (saved === "en-IN" || saved === "en-US") setLang(saved);
  }, []);

  const rec = useRecorder({
    lang,
    onText: (t) => {
      // The transcript is for review: it fills the bar and is never sent by itself.
      const next = spokenMentions(t);
      setText(next);
      setOpen(false);
      requestAnimationFrame(() => { own.current?.focus(); own.current?.setSelectionRange(next.length, next.length); });
    },
  });

  const mention = open ? activeMention(text, caret) : null;
  const options = mention ? filterApps(apps, mention.query).slice(0, 8) : [];
  const showList = Boolean(mention) && options.length > 0;

  // Escape closes the picker. Listen on window in the capture phase: dev overlays and the OpenUI inspector stop
  // Escape before it reaches React (the same reason as useMenuPanel in menu.tsx).
  useEffect(() => {
    if (!showList) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || e.target !== own.current) return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [showList]);

  const sync = (value: string, pos: number) => {
    setText(value);
    setCaret(pos);
    const m = activeMention(value, pos);
    setOpen(Boolean(m));
    setActive(0);
  };

  const pick = (slug: string) => {
    if (!mention) return;
    const r = insertMention(text, mention.start, caret, slug);
    setText(r.text);
    setCaret(r.caret);
    setOpen(false);
    requestAnimationFrame(() => { own.current?.focus(); own.current?.setSelectionRange(r.caret, r.caret); });
  };

  const submit = () => {
    const t = text.trim();
    if (!t || disabled) return;
    onSubmit(t);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (showList) {
      if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % options.length); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + options.length) % options.length); return; }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(options[active].toolkit); return; }
    }
    if (e.key === "Enter") { e.preventDefault(); submit(); }
  };

  const recording = rec.status === "recording" || rec.status === "starting";
  const hints = (Object.keys(COMPOSE_HINTS) as ComposeApp[]).filter((a) => apps.some((x) => x.toolkit === a));

  return (
    <div className="ab-do-wrap">
      <div className={`ab-do${recording ? " is-recording" : ""}`}>
        <span className="ab-label" aria-hidden="true">Do</span>
        {recording ? (
          <div className="ab-rec" role="group" aria-label="Recording">
            <span className="ab-rec-dot" aria-hidden="true" />
            <span className="ab-rec-meter" aria-hidden="true">
              {[0.08, 0.2, 0.35, 0.55, 0.75].map((t, i) => <i key={i} className={rec.level > t ? "on" : undefined} />)}
            </span>
            <span className="ab-mono ab-rec-time" role="timer" aria-live="off">{fmt(rec.seconds)} / {fmt(MAX_SECONDS)}</span>
            <span className="ab-rec-say">{rec.status === "starting" ? "Starting the microphone…" : "Listening. Say an app first, like “at Gmail”."}</span>
          </div>
        ) : (
          <input
            ref={own}
            id={DO_INPUT_ID}
            type="text"
            role="combobox"
            aria-label="Start an action. Type @ to pick an app."
            aria-expanded={showList}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={showList ? `${listId}-${active}` : undefined}
            aria-describedby={hintId}
            placeholder="@gmail email Priya the Q1 deck link…"
            value={text}
            maxLength={1000}
            disabled={rec.status === "uploading"}
            onChange={(e) => sync(e.target.value, e.target.selectionStart ?? e.target.value.length)}
            onSelect={(e) => { const el = e.currentTarget; setCaret(el.selectionStart ?? el.value.length); }}
            onKeyDown={onKeyDown}
            onBlur={() => setTimeout(() => setOpen(false), 120)}
          />
        )}
        {rec.status === "uploading" && <span className="ab-rec-busy" role="status"><span className="ab-spin" aria-hidden="true" />Transcribing…</span>}
        {recording ? (
          <>
            <button type="button" className="ab-do-icon" onClick={rec.cancel} aria-label="Cancel recording">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
            </button>
            <button type="button" className="ab-do-icon is-stop" onClick={rec.stop} disabled={rec.status === "starting"} aria-label="Stop and transcribe">
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>
            </button>
          </>
        ) : (
          <>
            <button type="button" className="ab-do-icon" onClick={() => void rec.start()} disabled={disabled || rec.status === "uploading"} aria-label="Dictate a request" aria-describedby={rec.message ? statusId : undefined}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
            </button>
            <button type="button" className="ab-do-icon is-send" onClick={submit} disabled={disabled || !text.trim() || rec.status === "uploading"} aria-label="Draft this action">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </>
        )}
      </div>

      {showList && (
        <ul id={listId} role="listbox" aria-label="Connected apps" className="ab-mentions">
          {options.map((a, i) => {
            const hint = COMPOSE_HINTS[a.toolkit as ComposeApp];
            return (
              <li key={a.toolkit} id={`${listId}-${i}`} role="option" aria-selected={i === active} className="ab-mention"
                onMouseDown={(e) => { e.preventDefault(); pick(a.toolkit); }} onMouseEnter={() => setActive(i)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logoUrl(a.toolkit)} alt="" width={20} height={20} />
                <span className="ab-mention-name">{a.name}<span className="ab-mono ab-muted"> @{a.toolkit}</span></span>
                <span className="ab-mention-does">{hint ? hint.does : "No actions yet"}</span>
              </li>
            );
          })}
        </ul>
      )}

      <div className="ab-do-hints" id={hintId}>
        {hints.length ? (
          <>
            <span className="ab-muted">Type @ for an app:</span>
            {hints.map((a) => (
              <button key={a} type="button" className="ab-do-hint" onClick={() => { const t = `@${a} `; setText(t); setCaret(t.length); requestAnimationFrame(() => { own.current?.focus(); own.current?.setSelectionRange(t.length, t.length); }); }}>
                <AppLogo toolkit={a} size={14} bare />
                {COMPOSE_HINTS[a].does}
              </button>
            ))}
          </>
        ) : (
          <span className="ab-muted">Connect Gmail, Google Calendar, GitHub, Jira or ClickUp to start actions here.</span>
        )}
        <label className="ab-do-lang">
          <select name="speech-lang" value={lang} onChange={(e) => { const v = e.target.value as SpeechLang; setLang(v); localStorage.setItem(LANG_KEY, v); }} aria-label="Speech language">
            <option value="en-US">English (US)</option>
            <option value="en-IN">English (India)</option>
          </select>
        </label>
      </div>
      {rec.message && (
        <p id={statusId} className={`ab-do-msg${rec.status === "denied" || rec.status === "error" ? " is-error" : ""}`} role={rec.status === "denied" || rec.status === "error" ? "alert" : "status"} data-rec={rec.status}>
          {rec.message}
          <button type="button" className="ab-btn ab-btn-ghost ab-btn-sm" onClick={rec.dismiss}>OK</button>
        </p>
      )}
    </div>
  );
}
