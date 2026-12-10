import { CardSkeleton, FeedRowsSkeleton, LoadingRegion, Sk, StatRowSkeleton } from "@/components/states";

/** Inbox skeleton: title + Ask bar, stat tiles, feed rows and the card pane (same layout as components/inbox.tsx). */
export default function Loading() {
  return (
    <LoadingRegion label="Loading your inbox">
      <div className="ab-topbar" aria-hidden="true">
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}><Sk h={32} w={120} /><Sk h={12} w={180} /></div>
        <div className="ab-ask" style={{ boxShadow: "none" }}><Sk h={14} w="60%" /></div>
        <Sk h={44} w={104} r={6} />
      </div>
      <StatRowSkeleton />
      <div className="ab-split">
        <section className="ab-feed" aria-hidden="true">
          <div style={{ display: "flex", gap: 8 }}><Sk h={32} w={60} r={6} /><Sk h={32} w={90} r={6} /><Sk h={32} w={90} r={6} /></div>
          <Sk h={12} w={80} />
          <FeedRowsSkeleton n={5} />
        </section>
        <div className="ab-detail ab-detail-sk" aria-hidden="true"><CardSkeleton /></div>
      </div>
    </LoadingRegion>
  );
}