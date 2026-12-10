import { Connections } from "@/components/connections";

export const metadata = { title: "Get started · Actionbox" };

export default async function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  const sp = await searchParams;
  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: 640 }}>
        <span className="ab-label ab-muted">Step 1 of 2</span>
        <h1 className="ab-display-l">Connect your apps.</h1>
        <p style={{ margin: 0, fontSize: 18, lineHeight: "26px" }}>
          Actionbox reads what needs you and turns each one into a card you resolve in one tap.
        </p>
      </div>
      <Connections from="onboarding" connectedParam={typeof sp.connected === "string" ? sp.connected : undefined} />
    </>
  );
}
