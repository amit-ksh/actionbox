"use client";
import { useState } from "react";
import { OpenUIView, type UiEvent } from "@/components/openui-view";

/** T-05 spike page: a streamed, model-generated card; every onAction event is logged below. */
export default function OpenUIDev() {
  const [i, setI] = useState(0);
  const [src, setSrc] = useState("");
  const [log, setLog] = useState<UiEvent[]>([]);
  return (
    <main style={{ padding: 32, display: "flex", flexDirection: "column", gap: 16, maxWidth: 760 }}>
      <h1 className="ab-heading">OpenUI spike</h1>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {[0, 1, 2, 3, 4, 5, 6].map((n) => (
          <button key={n} type="button" className={`ab-tone${i === n ? " is-on" : ""}`} onClick={() => setI(n)}>item {n + 1}</button>
        ))}
      </div>
      <span className="ab-label ab-muted" id="card-source">source: {src}</span>
      <OpenUIView key={i} url={`/api/dev/card?i=${i}`} onSource={setSrc} onAction={(e) => { console.log("onAction", e); setLog((l) => [{ type: e.type, params: e.params }, ...l]); }} />
      <pre id="action-log" className="ab-well ab-mono" style={{ fontSize: 12, whiteSpace: "pre-wrap" }}>{JSON.stringify(log, null, 2)}</pre>
    </main>
  );
}
