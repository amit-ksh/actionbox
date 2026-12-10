import { LoadingRegion, Sk, TilesSkeleton } from "@/components/states";

/** Connections skeleton: title, the three core app tiles, then the All apps catalogue tiles. */
export default function Loading() {
  return (
    <LoadingRegion label="Loading your connections">
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }} aria-hidden="true"><Sk h={32} w={200} /><Sk h={12} w={260} /></div>
      <TilesSkeleton n={3} />
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }} aria-hidden="true"><Sk h={24} w={120} /><Sk h={12} w={180} /></div>
      <TilesSkeleton n={6} min={220} h={140} />
    </LoadingRegion>
  );
}