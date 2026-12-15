"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { initializePaddle, type Paddle } from "@paddle/paddle-js";

type Metric = "items" | "ask" | "compose";
type Choice = "monthly" | "annual";
type Props = {
  plan: "free" | "pro";
  limits: Record<Metric, number>;
  used: Record<Metric, number>;
  email: string | null;
  userId: string;
  checkout: { token: string; env: "sandbox" | "production"; prices: Record<Choice, string> } | null;
  autoOpen: Choice | null;
  sub: { status: string; interval: string | null; periodEnd: string | null; cancelAt: string | null } | null;
};

const LABEL: Record<Metric, string> = { items: "New action items", ask: "Ask answers", compose: "Composed actions" };
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });

/** Plan, usage meters, Paddle overlay checkout (Free) and the Paddle customer portal (Pro). */
export function BillingPanel({ plan, limits, used, email, userId, checkout, autoOpen, sub }: Props) {
  const router = useRouter();
  const [paddle, setPaddle] = useState<Paddle | null>(null);
  const [state, setState] = useState<"idle" | "activating" | "error">("idle");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const opened = useRef(false);

  useEffect(() => {
    if (!checkout || plan === "pro") return;
    let live = true;
    initializePaddle({
      token: checkout.token,
      environment: checkout.env,
      eventCallback: (e) => {
        if (e.name === "checkout.completed") setState("activating");
        if (e.name === "checkout.error") setState("error");
      },
    }).then((p) => { if (live && p) setPaddle(p); }).catch(() => setState("error"));
    return () => { live = false; };
  }, [checkout, plan]);

  const open = useCallback((choice: Choice) => {
    if (!paddle || !checkout) return;
    paddle.Checkout.open({
      items: [{ priceId: checkout.prices[choice], quantity: 1 }],
      ...(email ? { customer: { email } } : {}),
      customData: { user_id: userId },
      settings: { displayMode: "overlay", variant: "one-page", allowLogout: !email },
    });
  }, [paddle, checkout, email, userId]);

  // From the landing page's "Go Pro" / "Go annual": open checkout once Paddle.js is ready.
  useEffect(() => {
    if (autoOpen && paddle && !opened.current) { opened.current = true; open(autoOpen); }
  }, [autoOpen, paddle, open]);

  // After payment, the webhook switches the plan; refresh until Pro shows (about a minute at most).
  useEffect(() => {
    if (state !== "activating") return;
    let n = 0;
    const t = setInterval(() => { n++; router.refresh(); if (n >= 30) clearInterval(t); }, 2000);
    return () => clearInterval(t);
  }, [state, router]);

  const manage = async () => {
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/billing/portal", { method: "POST" });
      const j = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
      if (r.ok && j.url) window.location.assign(j.url);
      else setMsg(j.error ?? "Couldn't open billing. Try again.");
    } finally { setBusy(false); }
  };

  return (
    <div className="ab-bill">
      <section className="ab-card ab-bill-plan" aria-labelledby="plan-h">
        <div className="ab-label ab-muted">Current plan</div>
        <h2 id="plan-h" className="ab-bill-name">{plan === "pro" ? "Pro" : "Free"}</h2>
        {plan === "pro" && sub && (
          <p className="ab-muted" style={{ margin: 0 }}>
            {sub.interval === "year" ? "$115.99 a year" : "$12 a month"}
            {sub.status === "past_due" && " · payment failed, Paddle is retrying. Update your card in Manage subscription."}
            {sub.cancelAt ? ` · ends ${day(sub.cancelAt)}` : sub.periodEnd ? ` · renews ${day(sub.periodEnd)}` : ""}
          </p>
        )}
        {plan === "free" && <p className="ab-muted" style={{ margin: 0 }}>Limits reset on the 1st of every month.</p>}
        {plan === "pro" && (
          <div><button type="button" className="ab-btn" onClick={manage} disabled={busy}>{busy ? "Opening…" : "Manage subscription"}</button></div>
        )}
        {msg && <p role="alert" className="ab-bill-err">{msg}</p>}
      </section>

      <section className="ab-card ab-bill-use" aria-labelledby="use-h">
        <h2 id="use-h" className="ab-label">This month</h2>
        {(Object.keys(LABEL) as Metric[]).map((m) => {
          const pct = Math.min(100, Math.round((used[m] / limits[m]) * 100));
          return (
            <div key={m} className="ab-bill-meter">
              <div className="ab-bill-row"><span>{LABEL[m]}</span><span className="ab-mono">{used[m]} / {limits[m].toLocaleString()}</span></div>
              <div className="ab-bill-bar" role="progressbar" aria-label={LABEL[m]} aria-valuemin={0} aria-valuemax={limits[m]} aria-valuenow={used[m]}>
                <span style={{ width: `${pct}%` }} className={pct >= 100 ? "is-full" : undefined} />
              </div>
            </div>
          );
        })}
      </section>

      {plan === "free" && (
        <section className="ab-bill-up" aria-labelledby="up-h">
          <h2 id="up-h" className="ab-label">Upgrade to Pro</h2>
          {state === "activating" && <p role="status" className="ab-bill-ok">Payment received. Switching you to Pro…</p>}
          {!checkout && <p className="ab-muted">Paid plans open soon.</p>}
          {checkout && (
            <div className="ab-bill-offers">
              <div className="ab-card ab-bill-offer">
                <div className="ab-label ab-muted">Pro monthly</div>
                <div className="ab-bill-price">$12<span className="ab-muted"> / month</span></div>
                <p className="ab-muted">1,000 action items, 83 Ask answers and 63 composed actions a month.</p>
                <button type="button" className="ab-btn ab-btn-primary" disabled={!paddle} onClick={() => open("monthly")}>Go Pro</button>
              </div>
              <div className="ab-card ab-bill-offer">
                <div className="ab-label ab-muted">Pro annual · save 19%</div>
                <div className="ab-bill-price">$115.99<span className="ab-muted"> / year</span></div>
                <p className="ab-muted">Everything in Pro for 12 months.</p>
                <button type="button" className="ab-btn" disabled={!paddle} onClick={() => open("annual")}>Go annual</button>
              </div>
            </div>
          )}
          {state === "error" && <p role="alert" className="ab-bill-err">Checkout didn&apos;t load. Refresh the page and try again.</p>}
          <p className="ab-muted ab-bill-fine">
            Payments are handled by Paddle, our reseller. Cancel any time. See the <Link href="/terms">Terms</Link> and <Link href="/refunds">Refund Policy</Link>.
          </p>
        </section>
      )}
    </div>
  );
}
