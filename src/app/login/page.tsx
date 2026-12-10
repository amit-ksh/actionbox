import { redirect } from "next/navigation";
import { getUser } from "@/server/auth";
import { Logo, PixelField } from "@/components/ui";
import { authenticate } from "./actions";

export const metadata = { title: "Sign in · Actionbox" };

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don't match.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "An account with that email exists. Sign in instead.",
  USER_ALREADY_EXISTS: "An account with that email exists. Sign in instead.",
  PASSWORD_TOO_SHORT: "Use at least 8 characters for the password.",
  INVALID_INPUT: "Enter a valid email and a password of at least 8 characters.",
  INVALID_ORIGIN: "This site isn't trusted by the backend yet.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getUser()) redirect("/inbox");
  const sp = await searchParams;
  const mode = sp.mode === "signup" ? "signup" : "signin";
  const error = typeof sp.error === "string" ? (MESSAGES[sp.error] ?? "Couldn't sign you in. Try again in a moment.") : null;

  return (
    <main style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <div style={{ padding: "24px 32px" }}>
        <Logo />
      </div>
      <div style={{ flex: 1, display: "grid", placeItems: "center", padding: 24 }}>
        <form action={authenticate} className="ab-card is-open" style={{ width: "100%", maxWidth: 420, padding: 28, display: "flex", flexDirection: "column", gap: 16 }}>
          <input type="hidden" name="mode" value={mode} />
          <h1 className="ab-heading">{mode === "signup" ? "Create your account" : "Sign in"}</h1>
          <p className="ab-muted" style={{ margin: 0, fontSize: 14 }}>
            Connect Gmail, GitHub and Calendar. Burn what needs you.
          </p>
          {error && (
            <div role="alert" className="ab-callout ab-callout-warn">
              {error}
            </div>
          )}
          {sp.signedout && !error && <div className="ab-callout">You&apos;re signed out.</div>}
          {mode === "signup" && (
            <label className="ab-field">
              Name
              <input className="ab-input" name="name" autoComplete="name" />
            </label>
          )}
          <label className="ab-field">
            Email
            <input className="ab-input" name="email" type="email" autoComplete="email" required />
          </label>
          <label className="ab-field">
            Password
            <input className="ab-input" name="password" type="password" minLength={8} autoComplete={mode === "signup" ? "new-password" : "current-password"} required />
          </label>
          <button type="submit" className="ab-btn ab-btn-primary">
            {mode === "signup" ? "Create account" : "Sign in"}
          </button>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14 }}>
            <a href={mode === "signup" ? "/login" : "/login?mode=signup"}>
              {mode === "signup" ? "I have an account" : "Create an account"}
            </a>
            <a className="ab-bracket ab-bracket-ink" href="/demo">Try the demo</a>
          </div>
        </form>
      </div>
      <div style={{ overflow: "hidden" }}>
        <PixelField cols={60} rows={5} seed={11} />
      </div>
    </main>
  );
}
