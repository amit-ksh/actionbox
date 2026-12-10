"use client";
import { useEffect, useState } from "react";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Registers the service worker and shows a custom install prompt after the first resolved action (07 §6). */
export function Pwa() {
  const [evt, setEvt] = useState<BIP | null>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    const onBip = (e: Event) => { e.preventDefault(); setEvt(e as BIP); };
    const onResolved = () => { if (!localStorage.getItem("ab-install-dismissed")) setShow(true); };
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("ab:resolved", onResolved);
    return () => { window.removeEventListener("beforeinstallprompt", onBip); window.removeEventListener("ab:resolved", onResolved); };
  }, []);
  if (!show || !evt) return null;
  return (
    <div className="ab-toast ab-in" role="dialog" aria-label="Install Actionbox" style={{ position: "fixed", right: 24, bottom: "calc(88px + env(safe-area-inset-bottom))", zIndex: 55, maxWidth: 360 }}>
      <span style={{ flex: 1 }}>First one burned. Install Actionbox for one-tap access?</span>
      <button type="button" onClick={async () => { await evt.prompt(); setShow(false); }}>Install</button>
      <button type="button" onClick={() => { localStorage.setItem("ab-install-dismissed", "1"); setShow(false); }}>Later</button>
    </div>
  );
}
