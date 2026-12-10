"use client";
import "./globals.css";
import { useEffect } from "react";
import { ErrorScreen } from "@/components/error-screen";

/** Last-resort boundary (errors in the root layout). Renders its own <html> and <body>; styles come from globals.css only. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  // No theme script here (it needs the CSP nonce of the root layout): apply the saved theme after mount.
  useEffect(() => {
    try {
      const t = localStorage.getItem("ab-theme") || "system";
      const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
    } catch { /* keep light */ }
  }, []);
  return (
    <html lang="en">
      <body>
        <title>Something went wrong · Actionbox</title>
        <main className="ab-errpage-wrap">
          <ErrorScreen
            code="Something broke"
            title="Actionbox hit a snag."
            message="Something went wrong while loading the app. Try again in a moment."
            digest={error instanceof Error ? (error as Error & { digest?: string }).digest : undefined}
            actions={
              <>
                <button type="button" className="ab-btn ab-btn-primary" onClick={() => retry()}>Retry</button>
                {/* A plain link: the app shell itself failed, so do a full load. */}
                <a className="ab-btn" href="/inbox">Go to inbox</a>
              </>
            }
          />
        </main>
      </body>
    </html>
  );
}