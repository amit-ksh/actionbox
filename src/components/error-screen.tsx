"use client";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Full-page error / not-found message. Focus moves to the heading so keyboard and screen-reader users land on it.
 * Never shows the error itself (stack, message or secrets): only the digest goes to the console for support.
 */
export function ErrorScreen({ title, message, digest, actions, code }: { title: string; message: string; digest?: string; actions: ReactNode; code?: string }) {
  const h = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    h.current?.focus();
    if (digest) console.error("Actionbox error digest:", digest);
  }, [digest]);
  return (
    <div className="ab-errpage" role="alert">
      {code && <span className="ab-label ab-muted">{code}</span>}
      <h1 ref={h} tabIndex={-1} className="ab-display-l ab-errpage-title">{title}</h1>
      <p className="ab-errpage-msg">{message}</p>
      <div className="ab-errpage-actions">{actions}</div>
    </div>
  );
}