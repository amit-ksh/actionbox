import { Logo } from "@/components/ui";

export const metadata = { title: "Offline · Actionbox" };

export default function Offline() {
  return (
    <main style={{ minHeight: "100dvh", padding: 32, display: "flex", flexDirection: "column", gap: 24 }}>
      <Logo />
      <div className="ab-alldone" style={{ maxWidth: 560 }}>
        <h1 className="ab-display-l">You&apos;re offline.</h1>
        <p className="ab-muted" style={{ margin: 0 }}>Your last inbox is still here once a page has loaded. Actions wait until you&apos;re back online.</p>
        <a className="ab-btn ab-btn-primary" style={{ alignSelf: "flex-start" }} href="/inbox">Try again</a>
      </div>
    </main>
  );
}
