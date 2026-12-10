import { CardSkeleton, LoadingRegion, Sk } from "@/components/states";

/** Ask skeleton: title, Ask bar, suggestion chips and an answer screen. */
export default function Loading() {
  return (
    <LoadingRegion label="Loading Ask">
      <Sk h={32} w={90} />
      <div className="ab-ask" style={{ boxShadow: "none" }} aria-hidden="true"><Sk h={14} w="60%" /></div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }} aria-hidden="true">{[150, 170, 130, 160].map((w) => <Sk key={w} h={28} w={w} r={999} />)}</div>
      <CardSkeleton label="Loading the answer" />
    </LoadingRegion>
  );
}