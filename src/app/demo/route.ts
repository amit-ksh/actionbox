import { NextResponse } from "next/server";
import { DEMO_COOKIE } from "@/server/auth";
import { DEMO_STATE } from "@/server/items";

/** /demo sets the demo cookie (seeded items, simulated actions, no API calls) and opens the inbox. */
export async function GET(req: Request) {
  const res = NextResponse.redirect(new URL("/inbox", req.url), 303);
  const opts = { path: "/", sameSite: "lax" as const, httpOnly: true, maxAge: 60 * 60 * 24 * 7 };
  res.cookies.set(DEMO_COOKIE, "1", opts);
  res.cookies.set(DEMO_STATE, "{}", opts);
  res.cookies.set("ab_demo_composed", "[]", opts); // composer actions simulated in this browser (Activity)
  return res;
}
