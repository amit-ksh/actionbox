// Pure helpers for sign-up, email verification and password reset (no server or browser APIs; unit-tested).

/** The backend sends one verification or reset email per address per minute; a second one inside it is skipped. */
export const RESEND_WINDOW_S = 60;

/** Cookie that remembers which address we just emailed, so /login can show "Check your email" and resend. */
export const PENDING_COOKIE = "ab_pending";

export type PendingKind = "verify" | "reset";
export type Pending = { email: string; sentAt: number; kind: PendingKind; unverified?: boolean };

export function encodePending(p: Pending): string {
  return JSON.stringify({ e: p.email, t: p.sentAt, k: p.kind, ...(p.unverified ? { u: 1 } : {}) });
}

export function decodePending(raw: string | undefined | null): Pending | null {
  if (!raw) return null;
  try {
    const j = JSON.parse(raw) as { e?: unknown; t?: unknown; k?: unknown; u?: unknown };
    if (typeof j.e !== "string" || !j.e.includes("@") || j.e.length > 254) return null;
    if (typeof j.t !== "number" || !Number.isFinite(j.t)) return null;
    const kind = j.k === "reset" ? "reset" : j.k === "verify" ? "verify" : null;
    if (!kind) return null;
    return { email: j.e, sentAt: j.t, kind, ...(j.u === 1 ? { unverified: true } : {}) };
  } catch {
    return null;
  }
}

/** Whole seconds left before another email may be requested (0 = now). */
export function resendWaitSeconds(sentAt: number, now: number, windowS = RESEND_WINDOW_S): number {
  const left = Math.ceil((sentAt + windowS * 1000 - now) / 1000);
  return Math.max(0, Math.min(windowS, left));
}

/**
 * Domains reserved for documentation and testing (RFC 2606 / 6761). The backend's shared no-reply sender
 * silently refuses them (2xx, but no email), so such an account could never verify: refuse it up front.
 */
export function isReservedEmailDomain(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@").pop() ?? "";
  if (!domain) return false;
  if (/^example\.(com|net|org)$/.test(domain) || domain === "example") return true;
  return /\.(test|example|invalid|localhost|local)$/.test(domain) || /\.example\.(com|net|org)$/.test(domain);
}

/** Up to two initials for the avatar: from the name, else from the email's local part. */
export function initials(name?: string | null, email?: string | null): string {
  const words = (name ?? "").trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (words.length >= 2) return (first(words[0]) + first(words[words.length - 1])).toUpperCase();
  if (words.length === 1) return [...words[0].replace(/[^\p{L}\p{N}]/gu, "")].slice(0, 2).join("").toUpperCase() || "?";
  const local = (email ?? "").split("@")[0].replace(/[^\p{L}\p{N}]/gu, "");
  return [...local].slice(0, 2).join("").toUpperCase() || "?";
}
const first = (w: string) => [...w.replace(/[^\p{L}\p{N}]/gu, "")][0] ?? "";

/** Messages for the backend's `/auth` error codes (match on `code`, never on the translated message). */
export const AUTH_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don't match.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "An account with that email exists. Sign in instead.",
  USER_ALREADY_EXISTS: "An account with that email exists. Sign in instead.",
  PASSWORD_TOO_SHORT: "Use at least 8 characters for the password.",
  PASSWORD_TOO_LONG: "Use at most 128 characters for the password.",
  INVALID_INPUT: "Enter a valid email and a password of at least 8 characters.",
  INVALID_EMAIL: "Enter a valid email address.",
  INVALID_ORIGIN: "This site isn't trusted by the backend yet.",
  RESERVED_EMAIL_DOMAIN: "We can't send email to that domain (it's reserved for testing). Use a real address.",
  over_request_rate_limit: "Too many email requests for this address. Wait a minute, then try again.",
  RATE_LIMITED: "Too many email requests for this address. Wait a minute, then try again.",
  INVALID_TOKEN: "That reset link isn't valid any more. Request a new one.",
  TOKEN_EXPIRED: "That link has expired. Request a new one.",
  PASSWORD_MISMATCH: "The two passwords don't match.",
  MISSING_TOKEN: "That link is missing its token. Request a new one.",
  EMAIL_PASSWORD_SIGN_UP_DISABLED: "New sign-ups are closed right now.",
  DATABASE_UNAVAILABLE: "Sign-in is starting up. Try again in a minute.",
};

export function authMessage(code: string | null | undefined, fallback = "Couldn't sign you in. Try again in a moment."): string | null {
  if (!code) return null;
  return AUTH_MESSAGES[code] ?? (code === "429" ? AUTH_MESSAGES.RATE_LIMITED : fallback);
}

/** The app's own origin for emailed links, from the request (Origin header first, then forwarded host). */
export function requestOrigin(h: { get(name: string): string | null }, fallback?: string): string | null {
  const origin = h.get("origin");
  if (origin && /^https?:\/\/[^/\s]+$/i.test(origin)) return origin;
  const host = h.get("x-forwarded-host")?.split(",")[0].trim() || h.get("host");
  if (host && /^[a-z0-9.\-:[\]]+$/i.test(host)) {
    const proto = h.get("x-forwarded-proto")?.split(",")[0].trim() || (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
    return `${proto}://${host}`;
  }
  if (fallback) {
    try { return new URL(fallback).origin; } catch { /* ignore */ }
  }
  return null;
}
