import type { CSSProperties, ReactNode } from "react";

/* Shared loading / empty / error states. Server-safe (no hooks): used by loading.tsx files and client components. */

export function Sk({ h, w, r, style }: { h: number | string; w?: number | string; r?: number; style?: CSSProperties }) {
  return <div className="ab-skeleton" style={{ height: h, width: w, borderRadius: r, ...style }} />;
}

/** Inline error with a short human message and an optional Retry. role="alert" so screen readers hear it once. */
export function ErrorState({ message, onRetry, retryLabel = "Retry", children }: { message: string; onRetry?: () => void; retryLabel?: string; children?: ReactNode }) {
  return (
    <div className="ab-callout ab-callout-warn ab-errstate" role="alert">
      <span>{message}</span>
      {children}
      {onRetry && <button type="button" className="ab-btn ab-btn-sm" onClick={onRetry}>{retryLabel}</button>}
    </div>
  );
}

export function StatRowSkeleton({ n = 4 }: { n?: number }) {
  return (
    <div className="ab-stats" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={`ab-stat${i === 1 ? " is-violet" : ""}`}>
          <Sk h={12} w="60%" />
          <Sk h={36} w="40%" />
        </div>
      ))}
    </div>
  );
}

export function FeedRowsSkeleton({ n = 4 }: { n?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="ab-feedrow ab-feedrow-sk" aria-hidden="true">
          <Sk h={32} w={32} r={6} />
          <span className="ab-feedrow-text" style={{ gap: 8 }}>
            <Sk h={14} w={`${70 - i * 8}%`} />
            <Sk h={12} w="50%" />
          </span>
          <Sk h={22} w={56} r={999} />
        </div>
      ))}
    </>
  );
}

/** Card pane while the OpenUI stream starts: header, title, context well, action bar. */
export function CardSkeleton({ label = "Building the card" }: { label?: string }) {
  return (
    <div className="ab-card is-open ab-card-sk" aria-busy="true" aria-label={label} role="status">
      <div style={{ display: "flex", gap: 8 }}><Sk h={28} w={92} r={6} /><Sk h={22} w={64} r={999} /></div>
      <Sk h={26} w="80%" />
      <Sk h={14} w="60%" />
      <Sk h={76} r={6} />
      <div style={{ display: "flex", gap: 12 }}><Sk h={44} w={120} r={6} /><Sk h={44} w={140} r={6} /></div>
    </div>
  );
}

export function HeatmapSkeleton() {
  return (
    <section className="ab-card ab-heat-card" aria-hidden="true">
      <Sk h={14} w={160} />
      <div className="ab-heat-scroll">
        <div className="ab-heat-grid ab-heat-sk" style={{ gridTemplateRows: "repeat(7, 12px)", gridAutoColumns: 12, gap: 3, display: "grid", gridAutoFlow: "column" }}>
          {Array.from({ length: 26 * 7 }, (_, i) => <i key={i} className="ab-skeleton" style={{ width: 12, height: 12, borderRadius: 2 }} />)}
        </div>
      </div>
    </section>
  );
}

export function TilesSkeleton({ n = 3, min = 240, h = 180 }: { n?: number; min?: number; h?: number }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(min(${min}px, 100%), 1fr))`, gap: 20 }} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="ab-tile" style={{ height: h }}>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}><Sk h={40} w={40} r={6} /><Sk h={18} w="50%" /></div>
          <Sk h={12} w="40%" />
          <Sk h={14} w="90%" />
          <Sk h={36} w={110} r={6} />
        </div>
      ))}
    </div>
  );
}

/** Wrapper for route-level loading.tsx skeletons: one busy region with a hidden label. */
export function LoadingRegion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="ab-loading" aria-busy="true" role="status" aria-label={label}>
      <span className="ab-sr">{label}</span>
      {children}
    </div>
  );
}
