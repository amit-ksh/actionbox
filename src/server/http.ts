import "server-only";
import { getUser, type AppUser } from "./auth";
import { ActionError } from "./actions";

/** Machine-readable error codes by status, so every API error is `{ error, code }`. */
const CODES: Record<number, string> = {
  400: "bad_request", 401: "unauthorized", 402: "plan_limit", 403: "forbidden", 404: "not_found", 409: "conflict", 422: "unprocessable",
  429: "rate_limited", 500: "server_error", 502: "upstream_error", 503: "unavailable", 504: "timeout",
};
export const errorCode = (status: number) => CODES[status] ?? (status >= 500 ? "server_error" : "bad_request");

/** JSON response, never cached. An error body (status ≥ 400 with `error`) always gets a `code`. */
export const json = (body: unknown, status = 200, headers?: HeadersInit) => {
  const b = status >= 400 && body && typeof body === "object" && "error" in body && !("code" in body) ? { ...body, code: errorCode(status) } : body;
  return Response.json(b, { status, headers: { "cache-control": "no-store", ...headers } });
};

/** Route wrapper: requires a user (or demo), turns thrown errors into JSON. Stack traces stay in the server log. */
export function withUser<A extends unknown[]>(fn: (user: AppUser, req: Request, ...rest: A) => Promise<Response>, opts: { allowDemo?: boolean } = { allowDemo: true }) {
  return async (req: Request, ...rest: A) => {
    const user = await getUser();
    if (!user) return json({ error: "Sign in first." }, 401);
    if (user.demo && opts.allowDemo === false) return json({ error: "Not available in demo mode." }, 403);
    try {
      return await fn(user, req, ...rest);
    } catch (err) {
      if (err instanceof ActionError) return json({ error: err.message }, err.status);
      console.error(req.method, new URL(req.url).pathname, err);
      return json({ error: "Something went wrong. Try again." }, 500);
    }
  };
}

const hits = new Map<string, number[]>();
/**
 * Best-effort per-instance rate limit (sliding window). Returns the seconds to wait, or 0 when allowed.
 * Serverless instances do not share it; it only stops one client from hammering the model.
 */
export function rateLimited(key: string, max: number, windowMs: number): number {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= max) {
    hits.set(key, list);
    return Math.ceil((windowMs - (now - list[0])) / 1000);
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return 0;
}
