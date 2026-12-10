"use client";
import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

/**
 * Submit button for "Resend email". The backend sends one email per address per minute, so it stays disabled
 * for `wait` seconds (computed on the server, so clock skew doesn't matter) and counts down.
 */
export function ResendButton({ wait, label }: { wait: number; label: string }) {
  const [left, setLeft] = useState(wait);
  const { pending } = useFormStatus();
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const blocked = left > 0 || pending;
  return (
    <>
      <button type="submit" className="ab-btn" disabled={blocked} aria-describedby="ab-resend-hint">
        {pending ? "Sending…" : left > 0 ? `${label} (${left}s)` : label}
      </button>
      <span id="ab-resend-hint" className="ab-sr" aria-live="polite">
        {left > 0 ? "" : "You can send another email now."}
      </span>
    </>
  );
}
