import tokens from "../../../../design/design-system/project/tokens.json";

export const metadata = { title: "Tokens · Actionbox" };

function Theme({ theme }: { theme: "light" | "dark" }) {
  return (
    <section data-theme={theme} style={{ background: "var(--paper)", color: "var(--ink)", padding: 24, flex: "1 1 420px", border: "2px solid var(--line)", borderRadius: 10 }}>
      <h2 className="ab-heading">{theme === "light" ? "Paper" : "Ink"}</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12, marginTop: 16 }}>
        {tokens.color.tokens.map((t) => (
          <div key={t.name} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ height: 48, background: `var(--${t.name})`, border: "2px solid var(--line)", borderRadius: 6 }} />
            <span className="ab-label">{t.name}</span>
            <span className="ab-mono ab-muted" style={{ fontSize: 12 }}>{t.value[theme]}</span>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 24 }}>
        <span className="ab-display" style={{ fontSize: 64, fontWeight: 600, lineHeight: 0.95, letterSpacing: "-0.04em" }}>All burned down</span>
        <span className="ab-heading">Inbox</span>
        <span className="ab-card-title">Review: refactor auth middleware</span>
        <span>Maya requested your review two hours ago.</span>
        <span className="ab-label">[ connect your apps ]</span>
        <span className="ab-stat-num">12</span>
      </div>
      <div style={{ display: "flex", gap: 16, marginTop: 24 }}>
        <div style={{ width: 80, height: 48, background: "var(--surface)", border: "2px solid var(--line)", borderRadius: 6, boxShadow: "var(--shadow-block)" }} />
        <div style={{ width: 80, height: 48, background: "var(--surface)", border: "2px solid var(--line)", borderRadius: 10, boxShadow: "var(--shadow-violet)" }} />
        <div style={{ width: 80, height: 48, background: "var(--surface)", border: "2px solid var(--line)", borderRadius: 18, boxShadow: "var(--shadow-pressed)" }} />
      </div>
    </section>
  );
}

export default function TokensPage() {
  return (
    <main style={{ padding: 32, display: "flex", flexWrap: "wrap", gap: 24 }}>
      <Theme theme="light" />
      <Theme theme="dark" />
    </main>
  );
}
