import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerAuth } from "@aws-amplifygen3/auth-js/server";

export const DEMO_COOKIE = "ab_demo";
export const DEMO_USER_ID = "demo";

export type AppUser = { id: string; email?: string | null; name?: string | null; demo: boolean };

const backendUrl = () => process.env.AMPLIFY_BACKEND_URL ?? "";
const publishableKey = () => process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? "";

/** The signed-in user of this request, or the demo user, or null. */
export async function getUser(): Promise<AppUser | null> {
  const jar = await cookies();
  if (jar.get(DEMO_COOKIE)?.value === "1") return { id: DEMO_USER_ID, name: "Demo", demo: true };
  if (!backendUrl() || !publishableKey()) return null;
  try {
    const auth = createServerAuth({ baseUrl: `${backendUrl()}/auth`, publishableKey: publishableKey(), cookies: jar });
    const { data } = await auth.getUser();
    const u = data?.user as { id: string; email?: string | null; name?: string | null } | null | undefined;
    return u ? { id: u.id, email: u.email, name: u.name, demo: false } : null;
  } catch {
    return null;
  }
}

/** For pages: redirect to /login when signed out. */
export async function requireUser(): Promise<AppUser> {
  const u = await getUser();
  if (!u) redirect("/login");
  return u;
}

type AuthResult = { error: string } | { cookie: { name: string; value: string; options: Record<string, unknown> } };

/** Posts to the backend's auth endpoint and returns the session cookie to set (backend-sdk-server.md). */
export async function authOnServer(path: "sign-in/email" | "sign-up/email", body: Record<string, string>): Promise<AuthResult> {
  const url = backendUrl();
  let answer: Response;
  try {
    answer = await fetch(`${url}/auth/${path}`, {
      method: "POST",
      headers: { apikey: publishableKey(), "content-type": "application/json", origin: new URL(url).origin },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return { error: "NETWORK" };
  }
  if (!answer.ok) {
    const j = (await answer.json().catch(() => ({}))) as { code?: string };
    return { error: String(j.code ?? answer.status) };
  }
  for (const line of answer.headers.getSetCookie()) {
    const [pair, ...attributes] = line.split(";");
    const name = pair.slice(0, pair.indexOf("=")).trim();
    const value = pair.slice(pair.indexOf("=") + 1);
    if (!name.endsWith("amplifygen3.session_token") || !value) continue;
    const maxAge = attributes.find((a) => a.trim().toLowerCase().startsWith("max-age="))?.split("=")[1];
    return {
      cookie: {
        name,
        value: decodeURIComponent(value),
        options: { httpOnly: true, secure: name.startsWith("__"), sameSite: "lax", path: "/", maxAge: Number(maxAge) || 60 * 60 * 24 * 30 },
      },
    };
  }
  return { error: "NO_SESSION_COOKIE" };
}

/**
 * Posts to an `/auth` route that sends email and sets no session (verification resend, password reset).
 * Answers `{ ok: true }` or the backend's error `code` (matched on `code`, never on the translated message).
 */
export async function authEmailOnServer(
  path: "send-verification-email" | "request-password-reset" | "reset-password",
  body: Record<string, string>,
): Promise<{ ok: true } | { ok: false; code: string; status: number }> {
  const url = backendUrl();
  if (!url) return { ok: false, code: "BACKEND_NOT_CONFIGURED", status: 0 };
  try {
    const answer = await fetch(`${url}/auth/${path}`, {
      method: "POST",
      headers: { apikey: publishableKey(), "content-type": "application/json", origin: new URL(url).origin },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (answer.ok) return { ok: true };
    const j = (await answer.json().catch(() => ({}))) as { code?: string };
    return { ok: false, code: String(j.code ?? answer.status), status: answer.status };
  } catch {
    return { ok: false, code: "NETWORK", status: 0 };
  }
}

export async function signOutOnServer() {
  const jar = await cookies();
  const token = jar.getAll().find((c) => c.name.endsWith("amplifygen3.session_token"));
  if (token && backendUrl()) {
    await fetch(`${backendUrl()}/auth/sign-out`, {
      method: "POST",
      headers: { apikey: publishableKey(), origin: new URL(backendUrl()).origin, cookie: `${token.name}=${encodeURIComponent(token.value)}` },
      cache: "no-store",
    }).catch(() => undefined);
  }
  for (const c of jar.getAll()) {
    if (c.name.includes("amplifygen3") || c.name === DEMO_COOKIE) jar.set(c.name, "", { maxAge: 0, path: "/", secure: c.name.startsWith("__"), httpOnly: true, sameSite: "lax" });
  }
}
