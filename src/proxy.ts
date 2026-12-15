import { NextResponse, type NextRequest } from "next/server";

// Nonce-based Content-Security-Policy (node_modules/next/dist/docs/app/guides/content-security-policy.md).
// Next.js reads the nonce from the request's CSP header and puts it on its own framework scripts;
// server components read `x-nonce` for the few inline scripts we own (theme-before-paint in the root layout).
// Keep this fast: no network or database calls (the platform stops proxy at ~10 s).

const dev = process.env.NODE_ENV === "development";
const backend = process.env.AMPLIFY_BACKEND_URL ? new URL(process.env.AMPLIFY_BACKEND_URL).origin : "";

/** Builds the policy for one nonce. Exported for unit tests. */
export function buildCsp(nonce: string, { secure = true }: { secure?: boolean } = {}): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://*.paddle.com", // inline style attributes throughout; no nonce here or 'unsafe-inline' is ignored
    "img-src 'self' data: blob: https://logos.composio.dev https://*.paddle.com",
    "font-src 'self' data: https://*.paddle.com",
    `connect-src 'self' ${backend} https://logos.composio.dev https://*.paddle.com${dev ? " ws: http://localhost:*" : ""}`.replace(/\s+/g, " "),
    // Paddle checkout opens in an iframe from (sandbox-)buy.paddle.com; Paddle.js itself loads under 'strict-dynamic'.
    "frame-src https://*.paddle.com",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(secure ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

function makeNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function proxy(request: NextRequest) {
  const nonce = makeNonce();
  const host = request.nextUrl.hostname;
  // upgrade-insecure-requests would break plain-http `next start` on localhost.
  const secure = !dev && host !== "localhost" && host !== "127.0.0.1";
  const csp = buildCsp(nonce, { secure });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: skip API routes, build assets, image optimisation, the service worker, the manifest and public files.
      source:
        "/((?!api/|_next/static|_next/image|favicon.ico|icons/|sw.js|manifest.webmanifest|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico|txt|xml|js|css|map)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
