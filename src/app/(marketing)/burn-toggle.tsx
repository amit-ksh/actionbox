"use client";
import { useEffect } from "react";

/** Wires the "Burn the chat" toggle in the static landing markup. */
export function BurnToggle() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-burn-root]");
    const btn = document.querySelector<HTMLButtonElement>("[data-burn-toggle]");
    if (!root || !btn) return;
    const onClick = () => {
      const on = root.classList.toggle("is-burned");
      btn.setAttribute("aria-pressed", String(on));
      // The dimmed preview rows are decorative until burned; then they are the content.
      for (const row of root.querySelectorAll("[data-burn-ghost]")) {
        if (on) row.removeAttribute("aria-hidden");
        else row.setAttribute("aria-hidden", "true");
      }
    };
    btn.addEventListener("click", onClick);
    return () => btn.removeEventListener("click", onClick);
  }, []);
  return null;
}
