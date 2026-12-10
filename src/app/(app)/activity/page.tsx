import { Activity } from "@/components/activity";

export const metadata = { title: "Activity · Actionbox" };

export default function ActivityPage() {
  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <h1 className="ab-heading">Activity</h1>
        <span className="ab-mono ab-muted" style={{ fontSize: 12 }}>EVERY ACTION YOU TOOK, DAY BY DAY</span>
      </div>
      <Activity />
    </>
  );
}
