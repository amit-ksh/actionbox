"use client";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type Toast = { id: number; text: string; kind?: "error" | "info"; actionLabel?: string; onAction?: () => void; ms?: number };
const Ctx = createContext<(t: Omit<Toast, "id">) => void>(() => undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const n = useRef(0);
  const push = useCallback((t: Omit<Toast, "id">) => {
    const id = ++n.current;
    setToasts((x) => [...x.slice(-2), { ...t, id }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), t.ms ?? 5000);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(24px + env(safe-area-inset-bottom))", zIndex: 60, display: "flex", flexDirection: "column", gap: 8, width: "min(92vw, 460px)" }}>
        {toasts.map((t) => (
          <div key={t.id} className={`ab-toast ab-in${t.kind === "error" ? " is-error" : ""}`} role={t.kind === "error" ? "alert" : "status"}>
            <span style={{ flex: 1 }}>{t.text}</span>
            {t.actionLabel && (
              <button type="button" onClick={() => { t.onAction?.(); setToasts((x) => x.filter((y) => y.id !== t.id)); }}>
                {t.actionLabel}
              </button>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
