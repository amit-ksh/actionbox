"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { authEmailOnServer, authOnServer, DEMO_COOKIE, signOutOnServer } from "@/server/auth";
import { decodePending, encodePending, isReservedEmailDomain, PENDING_COOKIE, requestOrigin, resendWaitSeconds, type Pending } from "@/lib/auth-flow";

const Email = z.string().trim().toLowerCase().email().max(254);
const Password = z.string().min(8).max(128);

const Form = z.object({
  email: Email,
  password: Password,
  name: z.string().max(80).optional(),
  mode: z.enum(["signin", "signup"]),
});

/** The app's own origin: emailed links come back here (a trusted origin: the deployed backend trusts its environment's Amplify URLs). */
async function appOrigin(): Promise<string> {
  return requestOrigin(await headers(), process.env.APP_URL) ?? "";
}

async function setPending(p: Pending) {
  const origin = await appOrigin();
  (await cookies()).set(PENDING_COOKIE, encodePending(p), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60,
    secure: origin.startsWith("https:"),
  });
}

async function readPending(): Promise<Pending | null> {
  return decodePending((await cookies()).get(PENDING_COOKIE)?.value);
}

/**
 * Sends `body` with a callback on our origin; if the backend refuses that callback (a dev server it doesn't trust:
 * INVALID_CALLBACK_URL), sends it again without one, so the link ends on the backend's own confirmation page instead.
 */
async function withCallback<T extends object>(
  key: "callbackURL" | "redirectTo",
  path: string,
  send: (extra: Record<string, string>) => Promise<T>,
): Promise<T> {
  const origin = await appOrigin();
  if (!origin) return send({});
  const first = await send({ [key]: `${origin}${path}` });
  const { error, code } = first as { error?: string; code?: string };
  if ([error, code].some((c) => c === "INVALID_CALLBACK_URL" || c === "INVALID_REDIRECT_URL")) {
    console.warn(`[auth] backend does not trust ${origin}; emailed link falls back to the backend's own page`);
    return send({});
  }
  return first;
}

export async function authenticate(formData: FormData) {
  const parsed = Form.safeParse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    name: String(formData.get("name") ?? "").trim() || undefined,
    mode: formData.get("mode") === "signup" ? "signup" : "signin",
  });
  const rawMode = formData.get("mode") === "signup" ? "signup" : "signin";
  if (!parsed.success) redirect(`/login?error=INVALID_INPUT&mode=${rawMode}`);
  const { email, password, name, mode } = parsed.data;

  if (mode === "signup") {
    if (isReservedEmailDomain(email)) redirect("/login?error=RESERVED_EMAIL_DOMAIN&mode=signup");
    const result = await withCallback("callbackURL", "/verified", (extra) =>
      authOnServer("sign-up/email", { email, password, name: name ?? email.split("@")[0], ...extra }),
    );
    // Verification on: 200 with no session, for a new address and for a registered one alike. Never says which.
    if ("error" in result && result.error === "NO_SESSION_COOKIE") {
      await setPending({ email, sentAt: Date.now(), kind: "verify" });
      redirect("/login?mode=check");
    }
    if ("error" in result) redirect(`/login?error=${encodeURIComponent(result.error)}&mode=signup`);
    return finishSignIn(result.cookie); // verification off: sign-up returns a session
  }

  const result = await authOnServer("sign-in/email", { email, password });
  if ("error" in result && result.error === "EMAIL_NOT_VERIFIED") {
    // The backend's refusal already re-sent the link (one per minute), so the resend countdown starts now.
    await setPending({ email, sentAt: Date.now(), kind: "verify", unverified: true });
    redirect("/login?mode=check");
  }
  if ("error" in result) redirect(`/login?error=${encodeURIComponent(result.error)}&mode=signin`);
  await finishSignIn(result.cookie);
}

async function finishSignIn(cookie: { name: string; value: string; options: Record<string, unknown> }): Promise<never> {
  const jar = await cookies();
  jar.set(DEMO_COOKIE, "", { maxAge: 0, path: "/" });
  jar.set(PENDING_COOKIE, "", { maxAge: 0, path: "/" });
  jar.set(cookie.name, cookie.value, cookie.options);
  redirect("/inbox");
}

/** "Resend email" on the Check-your-email screen. Honors the backend's one-email-per-minute window. */
export async function resendEmail() {
  const pending = await readPending();
  if (!pending) redirect("/login");
  if (resendWaitSeconds(pending.sentAt, Date.now()) > 0) redirect("/login?mode=check");
  const r = pending.kind === "reset"
    ? await withCallback("redirectTo", "/reset-password", (extra) => authEmailOnServer("request-password-reset", { email: pending.email, ...extra }))
    : await withCallback("callbackURL", "/verified", (extra) => authEmailOnServer("send-verification-email", { email: pending.email, ...extra }));
  if (!r.ok) redirect(`/login?mode=check&error=${encodeURIComponent(r.code)}`);
  await setPending({ ...pending, sentAt: Date.now() });
  redirect("/login?mode=check&resent=1");
}

/** "Forgot password": emails a reset link to /reset-password. Answers alike for known and unknown addresses. */
export async function requestReset(formData: FormData) {
  const parsed = Email.safeParse(String(formData.get("email") ?? ""));
  if (!parsed.success) redirect("/login?mode=forgot&error=INVALID_EMAIL");
  const email = parsed.data;
  if (isReservedEmailDomain(email)) redirect("/login?mode=forgot&error=RESERVED_EMAIL_DOMAIN");
  const pending = await readPending();
  // Same address inside the window: the backend would skip the email anyway; show the countdown instead.
  if (pending?.email === email && resendWaitSeconds(pending.sentAt, Date.now()) > 0) {
    await setPending({ email, sentAt: pending.sentAt, kind: "reset" });
    redirect("/login?mode=check");
  }
  const r = await withCallback("redirectTo", "/reset-password", (extra) => authEmailOnServer("request-password-reset", { email, ...extra }));
  if (!r.ok) redirect(`/login?mode=forgot&error=${encodeURIComponent(r.code)}`);
  await setPending({ email, sentAt: Date.now(), kind: "reset" });
  redirect("/login?mode=check");
}

/** /reset-password form: sets the new password with the emailed token, then back to sign-in. */
export async function resetPassword(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const back = (code: string) => `/reset-password?token=${encodeURIComponent(token)}&error=${code}`;
  if (!token || token.length > 512) redirect("/reset-password?error=MISSING_TOKEN");
  if (!Password.safeParse(password).success) redirect(back(password.length < 8 ? "PASSWORD_TOO_SHORT" : "PASSWORD_TOO_LONG"));
  if (password !== confirm) redirect(back("PASSWORD_MISMATCH"));
  const r = await authEmailOnServer("reset-password", { token, newPassword: password });
  if (!r.ok) redirect(back(encodeURIComponent(r.code)));
  (await cookies()).set(PENDING_COOKIE, "", { maxAge: 0, path: "/" });
  redirect("/login?reset=1");
}

export async function signOut() {
  await signOutOnServer();
  redirect("/login?signedout=1");
}
