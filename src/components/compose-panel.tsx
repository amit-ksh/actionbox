"use client";
import "./composer.css";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Renderer } from "@openuidev/react-lang";
import { composeLibrary } from "@/openui/library";
import { api, HttpError } from "@/lib/query";
import { useToast } from "@/components/toast";
import { CardSkeleton, ErrorState } from "@/components/states";
import { AppLogo } from "@/components/ui";
import { COMPOSE_DONE, fieldsToAction, firstIssue, type CardFields } from "@/lib/compose";
import { COMPOSE_APP, type ComposeApp, type ComposeRunType } from "@/lib/schemas";
import { nameOf } from "./composer";

/* ---------- the proposal panel ---------- */

type Proposal =
  | { kind: ComposeRunType; app: ComposeApp; lang: string; source: string }
  | { kind: "none"; app: string | null; reason: string; question?: string; connect?: string; source: string };

type UiEvent = { type: string; params: Record<string, unknown> };

/**
 * POST /api/compose -> an OpenUI card with every field editable -> ConfirmCompose (inline confirm in the card)
 * -> POST /api/compose/execute. Nothing runs without the user's confirm; the server validates everything again.
 */
export function ComposePanel({ text, onClose, onEdit, offline }: { text: string; onClose: () => void; onEdit: () => void; offline?: boolean }) {
  const [state, setState] = useState<{ s: "loading" } | { s: "error"; message: string; rate?: boolean } | { s: "ready"; p: Proposal }>({ s: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const toast = useToast();
  const qc = useQueryClient();

  useEffect(() => {
    const ctrl = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset when the request changes
    setState({ s: "loading" });
    setProblem(null);
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    api<Proposal>("/api/compose", { method: "POST", body: JSON.stringify({ text, timezone }), signal: ctrl.signal })
      .then((p) => setState({ s: "ready", p }))
      .catch((e) => {
        if (ctrl.signal.aborted) return;
        setState({ s: "error", message: e instanceof HttpError ? e.message : "Couldn't draft that.", rate: e instanceof HttpError && e.status === 429 });
      });
    return () => ctrl.abort();
  }, [text, attempt]);

  const settle = () => window.dispatchEvent(new Event("ab:action-settled"));

  const onAction = async (e: UiEvent) => {
    if (e.type === "DiscardCompose") { onClose(); return; }
    if (e.type !== "ConfirmCompose") { console.warn("ignored compose action", e.type); return; }
    if (offline) { setProblem("You're offline. Try again when you're back online."); settle(); return; }
    const parsed = fieldsToAction(e.params as CardFields);
    if (!parsed.success) { setProblem(firstIssue(parsed.error)); settle(); return; }
    const action = parsed.data;
    if (action.type === "none") { settle(); return; }
    setProblem(null);
    try {
      const r = await api<{ ok: boolean; url: string | null; simulated?: boolean; duplicate?: boolean }>("/api/compose/execute", {
        method: "POST",
        body: JSON.stringify({ action, confirmed: true, idempotencyKey: crypto.randomUUID() }),
      });
      if (!r.ok) throw new HttpError("That didn't go through. Try again.", 502);
      const app = COMPOSE_APP[action.type];
      const url = r.url && /^https:\/\//.test(r.url) ? r.url : null;
      toast({
        text: `${COMPOSE_DONE[action.type]}${r.simulated ? " (simulated)" : ""}`,
        actionLabel: url ? `Open in ${nameOf(app)}` : undefined,
        onAction: url ? () => window.open(url, "_blank", "noopener") : undefined,
        ms: 8000,
      });
      void qc.invalidateQueries({ queryKey: ["activity"] });
      onClose();
    } catch (err) {
      setProblem(err instanceof HttpError ? err.message : "That didn't go through. Try again.");
      settle();
    }
  };

  if (state.s === "loading") return <CardSkeleton label="Drafting the action" />;
  if (state.s === "error") {
    return <ErrorState message={state.rate ? "Too many requests in a short time. Wait a minute, then try again." : state.message} onRetry={() => setAttempt((a) => a + 1)} />;
  }
  const p = state.p;
  if (p.kind === "none") {
    return (
      <article className="ab-card is-open ab-in" data-testid="compose-none">
        <div className="ab-card-head">
          <div className="ab-card-meta">
            {p.app && <span className="ab-src"><AppLogo toolkit={p.app} size={18} bare />{nameOf(p.app)}</span>}
          </div>
          <h2 className="ab-card-title">{p.reason}</h2>
          {p.question && <p className="ab-card-why">{p.question}</p>}
        </div>
        <div className="ab-card-actions">
          <button type="button" className="ab-btn ab-btn-primary" onClick={onEdit}>Edit the request</button>
          {p.connect && <Link className="ab-btn" href="/connections">Connect {nameOf(p.connect)}</Link>}
          <button type="button" className="ab-btn ab-btn-ghost ab-btn-sm" onClick={onClose}>Close</button>
        </div>
      </article>
    );
  }
  return (
    <div className="ab-in" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <fieldset className="ab-fieldset" disabled={offline}>
        <div className="ab-openui" data-testid="compose-card">
          <Renderer library={composeLibrary} response={p.lang} isStreaming={false} onAction={(ev) => void onAction(ev as unknown as UiEvent)} />
        </div>
      </fieldset>
      {problem && <p className="ab-do-msg is-error" role="alert">{problem}</p>}
      <p className="ab-hint">You asked: “{text}”. Drafted {p.source === "demo" ? "from a demo template" : "with Amazon Bedrock"}, shown with OpenUI, run through Composio.</p>
    </div>
  );
}
