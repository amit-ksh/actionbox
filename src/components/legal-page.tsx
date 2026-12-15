import type { ReactNode } from "react";
import { Logo } from "@/components/ui";

/** Contact address the policies give. Change it in this one place. */
export const LEGAL_CONTACT = "support@actionbox.tech";
export const LEGAL_UPDATED = "December 14, 2026";

const LINKS = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/refunds", label: "Refunds" },
];

/** Shell for /terms, /privacy and /refunds: public pages, design tokens only, readable line length. */
export function LegalPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <main className="ab-legal">
      <header className="ab-legal-head">
        <Logo />
        <nav aria-label="Policies">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href}>{l.label}</a>
          ))}
        </nav>
      </header>
      <article>
        <h1 className="ab-display-l">{title}</h1>
        <p className="ab-muted">Last updated {LEGAL_UPDATED}</p>
        <p className="ab-legal-intro">{intro}</p>
        {children}
        <p className="ab-muted ab-legal-contact">
          Questions? Email <a href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>.
        </p>
      </article>
    </main>
  );
}
