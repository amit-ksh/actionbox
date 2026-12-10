import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { DEMO_COOKIE, signOutOnServer } from "@/server/auth";
import { DEMO_STATE } from "@/server/items";

/** POST /logout: ends the session and goes to /login, or, in the demo, clears the demo cookies and goes to the landing page. */
export async function POST(req: Request) {
  const jar = await cookies();
  const demo = jar.get(DEMO_COOKIE)?.value === "1";
  await signOutOnServer();
  jar.set(DEMO_STATE, "", { maxAge: 0, path: "/" });
  // 303 so the browser follows with a GET (a 307 would re-POST to the page).
  return NextResponse.redirect(new URL(demo ? "/" : "/login?signedout=1", req.url), 303);
}
