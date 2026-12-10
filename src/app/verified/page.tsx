import { getUser } from "@/server/auth";
import { Logo, PixelField } from "@/components/ui";

export const metadata = { title: "Email verified · Actionbox", referrer: "no-referrer" };

/**
 * Where the emailed verification link lands (the `callbackURL` sign-up sends). The backend verifies the token
 * before redirecting here; an expired or unknown token ends on the backend's own error page instead.
 */
export default async function VerifiedPage({ searchParams }: PageProps<"/verified">) {
  const sp = await searchParams;
  const failed = typeof sp.error === "string";
  const user = failed ? null : await getUser();
  return (
    <main style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <div style={{ padding: "24px 32px" }}>
        <Logo />
      </div>
      <div style={{ flex: 1, display: "grid", placeItems: "center", padding: 24 }}>
        <section className="ab-card is-open" style={{ width: "100%", maxWidth: 420, padding: 28, display: "flex", flexDirection: "column", gap: 16 }}>
          {failed ? (
            <>
              <h1 className="ab-heading">That link didn&apos;t work</h1>
              <div role="alert" className="ab-callout ab-callout-warn">
                The verification link has expired or was already replaced by a newer one.
              </div>
              <p className="ab-muted" style={{ margin: 0, fontSize: 14 }}>Sign in with your email and password: we&apos;ll send you a fresh link.</p>
              <a className="ab-btn ab-btn-primary" href="/login">Sign in</a>
            </>
          ) : (
            <>
              <h1 className="ab-heading">Email verified</h1>
              <p style={{ margin: 0 }}>Your address is confirmed. {user ? "You're all set." : "Sign in to connect your apps."}</p>
              {user ? (
                <a className="ab-btn ab-btn-primary" href="/inbox">Open Actionbox</a>
              ) : (
                <a className="ab-btn ab-btn-primary" href="/login?verified=1">Sign in</a>
              )}
            </>
          )}
        </section>
      </div>
      <div style={{ overflow: "hidden" }}>
        <PixelField cols={60} rows={5} seed={11} />
      </div>
    </main>
  );
}
