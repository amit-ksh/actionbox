"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { AskBar } from "@/components/ui";

const OpenUIView = dynamic(() => import("@/components/openui-view").then((m) => m.OpenUIView), { ssr: false });

const SUGGESTED = ["What's urgent today?", "Which PRs block others?", "Plan my afternoon", "Who am I waiting on?"];

export function AskPage({ initial }: { initial: string }) {
  const [q, setQ] = useState(initial);
  const [asked, setAsked] = useState(initial);
  const router = useRouter();
  return (
    <>
      <h1 className="ab-heading">Ask</h1>
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) setAsked(q.trim()); }}>
        <AskBar autoFocus placeholder="What's blocking the release?" value={q} onChange={(e) => setQ(e.target.value)} />
      </form>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {SUGGESTED.map((s) => (
          <button key={s} type="button" className="ab-tone" onClick={() => { setQ(s); setAsked(s); }}>{s}</button>
        ))}
      </div>
      {asked && (
        <OpenUIView key={asked} url="/api/ask" body={{ q: asked }} kind="ask"
          onAction={(e) => { if (e.type === "OpenItem") router.push(`/inbox#${String(e.params.itemId)}`); }} />
      )}
    </>
  );
}
