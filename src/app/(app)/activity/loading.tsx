import { HeatmapSkeleton, LoadingRegion, Sk, StatRowSkeleton } from "@/components/states";

/** Activity skeleton: title, three stat tiles, the heatmap grid and the day list. */
export default function Loading() {
  return (
    <LoadingRegion label="Loading your activity">
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }} aria-hidden="true"><Sk h={32} w={140} /><Sk h={12} w={220} /></div>
      <StatRowSkeleton n={3} />
      <HeatmapSkeleton />
      <div className="ab-group" aria-hidden="true">
        <Sk h={12} w={180} />
        {[0, 1, 2].map((i) => <Sk key={i} h={52} r={10} />)}
      </div>
    </LoadingRegion>
  );
}