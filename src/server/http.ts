import "server-only";
import { getUser, type AppUser } from "./auth";
import { ActionError } from "./actions";

export const json = (body: unknown, status = 200, headers?: HeadersInit) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });

/** Route wrapper: requires a user (or demo), turns thrown errors into JSON. */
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
