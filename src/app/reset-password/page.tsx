import { Logo, PixelField } from "@/components/ui";
import { authMessage } from "@/lib/auth-flow";
import { resetPassword } from "../login/actions";

// The token is in the URL: keep it out of Referer headers.
export const metadata = { title: "Choose a new password · Actionbox", referrer: "no-referrer" };

/** Where the emailed reset link lands (`redirectTo`); the backend appends `?token=`. */
export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const code = typeof sp.error === "string" ? sp.error : !token ? "MISSING_TOKEN" : null;
  const error = authMessage(code, "Couldn't change the password. Request a new link and try again.");
  const dead = !token || code === "INVALID_TOKEN" || code === "TOKEN_EXPIRED" || code === "MISSING_TOKEN";
  return (
    <main style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <div style={{ padding: "24px 32px" }}>
        <Logo />
      </div>
      <div style={{ flex: 1, display: "grid", placeItems: "center", padding: 24 }}>
        <form action={resetPassword} className="ab-card is-open" style={{ width: "100%", maxWidth: 420, padding: 28, display: "flex", flexDirection: "column", gap: 16 }}>
          <h1 className="ab-heading">Choose a new password</h1>
          {error && <div role="alert" className="ab-callout ab-callout-warn">{error}</div>}
          {dead ? (
            <a className="ab-btn ab-btn-primary" href="/login?mode=forgot">Request a new link</a>
          ) : (
            <>
              <input type="hidden" name="token" value={token} />
              <label className="ab-field">
                New password
                <input className="ab-input" name="password" type="password" minLength={8} maxLength={128} autoComplete="new-password" required />
              </label>
              <label className="ab-field">
                Repeat it
                <input className="ab-input" name="confirm" type="password" minLength={8} maxLength={128} autoComplete="new-password" required />
              </label>
              <button type="submit" className="ab-btn ab-btn-primary">Change password</button>
            </>
          )}
          <div style={{ fontSize: 14 }}>
            <a href="/login">Back to sign in</a>
          </div>
        </form>
      </div>
      <div style={{ overflow: "hidden" }}>
        <PixelField cols={60} rows={5} seed={11} />
      </div>
    </main>
  );
}
