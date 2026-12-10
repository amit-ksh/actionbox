import { Connections } from "@/components/connections";

export const metadata = { title: "Connections · Actionbox" };

export default async function ConnectionsPage({ searchParams }: PageProps<"/connections">) {
  const sp = await searchParams;
  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <h1 className="ab-heading">Connections</h1>
        <span className="ab-mono ab-muted" style={{ fontSize: 12 }}>GMAIL · GITHUB · GOOGLE CALENDAR · VIA COMPOSIO</span>
      </div>
      <Connections from="connections" connectedParam={typeof sp.connected === "string" ? sp.connected : undefined} />
    </>
  );
}
