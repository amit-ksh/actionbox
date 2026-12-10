import { LoadingRegion, Sk, TilesSkeleton } from "@/components/states";

/** Onboarding skeleton: step label, headline, lead, the three app tiles and the continue button. */
export default function Loading() {
  return (
    <LoadingRegion label="Loading setup">
      <div style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: 640 }} aria-hidden="true">
        <Sk h={12} w={90} /><Sk h={56} w="80%" /><Sk h={18} w="90%" />
      </div>
      <TilesSkeleton n={3} />
      <Sk h={44} w={220} r={6} />
    </LoadingRegion>
  );
}