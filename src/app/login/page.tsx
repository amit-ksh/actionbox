import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getUser } from "@/server/auth";
import { Logo, PixelField } from "@/components/ui";
import { authMessage, decodePending, PENDING_COOKIE, resendWaitSeconds } from "@/lib/auth-flow";
import { authenticate, requestReset, resendEmail } from "./actions";
import { ResendButton } from "./resend-button";

export const metadata = { title: "Sign in · Actionbox" };

/** Server-side countdown start (request time), so the client's clock doesn't matter. */
function secondsUntilResend(sentAt: number) {
  return resendWaitSeconds(sentAt, Date.now());
}

const card = { width: "100%", maxWidth: 420, padding: 28, display: "flex", flexDirection: "column", gap: 16 } as const;

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getUser()) redirect("/inbox");
  const sp = await searchParams;
  const pending = decodePending((await cookies()).get(PENDING_COOKIE)?.value);
  const requested = sp.mode === "signup" ? "signup" : sp.mode === "forgot" ? "forgot" : sp.mode === "check" ? "check" : "signin";
  // "check" needs the address we just emailed; without it (cookie expired) fall back to sign-in.
  const mode = requested === "check" && !pending ? "signin" : requested;
  const code = typeof sp.error === "string" ? sp.error : null;
  const error = authMessage(code, mode === "check" ? "Couldn't send the email. Try again in a moment." : undefined);

  let body: ReactNode;
  if (mode === "check" && pending) {
    const wait = secondsUntilResend(pending.sentAt);
    const reset = pending.kind === "reset";
    body = (
      <form action={resendEmail} className="ab-card is-open" style={card} data-testid="check-email">
        <h1 className="ab-heading">{pending.unverified ? "Verify your email first" : "Check your email"}</h1>
        {pending.unverified && (
          <div role="alert" className="ab-callout ab-callout-warn">
            Your email isn&apos;t verified yet, so you can&apos;t sign in. We&apos;ve sent a new verification link.
          </div>
        )}
        {error && <div role="alert" className="ab-callout ab-callout-warn">{error}</div>}
        {sp.resent && !error && <div role="status" className="ab-callout">Sent another email.</div>}
        <p style={{ margin: 0 }}>
          {reset ? "If there's an account for " : "We sent a verification link to "}
          <strong style={{ overflowWrap: "anywhere" }}>{pending.email}</strong>
          {reset ? ", we sent it a link to reset the password." : ". Open it to confirm the address, then sign in."}
        </p>
        <p className="ab-muted" style={{ margin: 0, fontSize: 14 }}>
          It comes from Actionbox&apos;s no-reply address and can take a minute to arrive. Not there? Check your spam or promotions folder.
        </p>
        <ResendButton wait={wait} label={reset ? "Resend reset email" : pending.unverified ? "Resend verification email" : "Resend email"} />
        <p className="ab-muted" style={{ margin: 0, fontSize: 13 }}>
          Still nothing after a few minutes? Our sender has a daily limit, so try again later.
        </p>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14, flexWrap: "wrap" }}>
          <a href="/login">Back to sign in</a>
          <a href={reset ? "/login?mode=forgot" : "/login?mode=signup"}>Use a different email</a>
        </div>
      </form>
    );
  } else if (mode === "forgot") {
    body = (
      <form action={requestReset} className="ab-card is-open" style={card}>
        <h1 className="ab-heading">Reset your password</h1>
        <p className="ab-muted" style={{ margin: 0, fontSize: 14 }}>
          Enter your account&apos;s email. We&apos;ll send a link to choose a new password.
        </p>
        {error && <div role="alert" className="ab-callout ab-callout-warn">{error}</div>}
        <label className="ab-field">
          Email
          <input className="ab-input" name="email" type="email" autoComplete="email" required defaultValue={pending?.email} />
        </label>
        <button type="submit" className="ab-btn ab-btn-primary">Email me a reset link</button>
        <div style={{ fontSize: 14 }}>
          <a href="/login">Back to sign in</a>
        </div>
      </form>
    );
  } else {
    const signup = mode === "signup";
    body = (
      <form action={authenticate} className="ab-card is-open" style={card}>
        <input type="hidden" name="mode" value={mode} />
        <h1 className="ab-heading">{signup ? "Create your account" : "Sign in"}</h1>
        <p className="ab-muted" style={{ margin: 0, fontSize: 14 }}>
          Connect Gmail, GitHub and Calendar. Burn what needs you.
        </p>
        {error && <div role="alert" className="ab-callout ab-callout-warn">{error}</div>}
        {sp.signedout && !error && <div role="status" className="ab-callout">You&apos;re signed out.</div>}
        {sp.reset && !error && <div role="status" className="ab-callout">Password changed. Sign in with your new password.</div>}
        {sp.verified && !error && <div role="status" className="ab-callout">Email verified. Sign in to continue.</div>}
        {signup && (
          <label className="ab-field">
            Name
            <input className="ab-input" name="name" autoComplete="name" />
          </label>
        )}
        <label className="ab-field">
          Email
          <input className="ab-input" name="email" type="email" autoComplete="email" required defaultValue={signup ? undefined : pending?.email} />
        </label>
        <label className="ab-field">
          Password
          <input className="ab-input" name="password" type="password" minLength={8} maxLength={128} autoComplete={signup ? "new-password" : "current-password"} required />
        </label>
        {signup && (
          <p className="ab-muted" style={{ margin: 0, fontSize: 13 }}>
            We&apos;ll email you a link to confirm the address before you sign in. By creating an account you agree to the{" "}
            <a href="/terms">Terms</a> and <a href="/privacy">Privacy Policy</a>.
          </p>
        )}
        <button type="submit" className="ab-btn ab-btn-primary">
          {signup ? "Create account" : "Sign in"}
        </button>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 14, flexWrap: "wrap" }}>
          <a href={signup ? "/login" : "/login?mode=signup"}>
            {signup ? "I have an account" : "Create an account"}
          </a>
          {!signup && <a href="/login?mode=forgot">Forgot password?</a>}
          <a className="ab-bracket ab-bracket-ink" href="/demo">Try the demo</a>
        </div>
      </form>
    );
  }

  return (
    <main style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
      <div style={{ padding: "24px 32px" }}>
        <Logo />
      </div>
      <div style={{ flex: 1, display: "grid", placeItems: "center", padding: 24 }}>{body}</div>
      <div style={{ overflow: "hidden" }}>
        <PixelField cols={60} rows={5} seed={11} />
      </div>
    </main>
  );
}
