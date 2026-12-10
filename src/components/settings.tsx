"use client";
import { useEffect, useState } from "react";

type Theme = "system" | "light" | "dark";

function apply(t: Theme) {
  const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

export function Settings() {
  const [theme, setTheme] = useState<Theme>("system");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- read the saved theme after hydration
  useEffect(() => setTheme((localStorage.getItem("ab-theme") as Theme) || "system"), []);
  return (
    <div className="ab-card" style={{ padding: 24, maxWidth: 560, display: "flex", flexDirection: "column", gap: 16 }}>
      <span className="ab-label">Theme</span>
      <div className="ab-tones" role="radiogroup" aria-label="Theme">
        {(["system", "light", "dark"] as Theme[]).map((t) => (
          <button key={t} type="button" role="radio" aria-checked={theme === t} className={`ab-tone${theme === t ? " is-on" : ""}`}
            onClick={() => { setTheme(t); localStorage.setItem("ab-theme", t); apply(t); }}>
            {t}
          </button>
        ))}
      </div>
      <span className="ab-muted" style={{ fontSize: 13 }}>Outbound actions always ask you to confirm. Actionbox stores summaries and ids, never full message bodies.</span>
    </div>
  );
}
