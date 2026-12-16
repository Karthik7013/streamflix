import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

const BLOCKED_BOTS = [
  "semrush",
  "ahrefs",
  "mj12bot",
  "dotbot",
  "blexbot",
  "dataforseo",
  "petalbot",
  "sogou",
  "exabot",
  "ia_archiver",
  "archive.org_bot",
  "censys",
  "shodan",
  "masscan",
  "zgrab",
];

const ADMIN_PATHS = ["/admin"];
const PROTECTED_PATHS = ["/watchlist", "/settings"];
const AUTH_PATHS = ["/login", "/forgot-password", "/reset-password"];

function isAdminPath(pathname: string) {
  return ADMIN_PATHS.some((path) => pathname.startsWith(path));
}

function isProtectedPath(pathname: string) {
  return PROTECTED_PATHS.some((path) => pathname.startsWith(path));
}

function isAuthPath(pathname: string) {
  return AUTH_PATHS.some((path) => pathname.startsWith(path));
}

function appliesLegacyMiddleware(pathname: string) {
  return (
    !pathname.startsWith("/api") &&
    !pathname.startsWith("/_next/static") &&
    !pathname.startsWith("/_next/image") &&
    ![
      "/favicon.ico",
      "/manifest.json",
      "/robots.txt",
      "/sitemap.xml",
    ].some((path) => pathname.startsWith(path)) &&
    !/\.(png|svg|ico)$/.test(pathname)
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const ua = request.headers.get("user-agent")?.toLowerCase() ?? "";

  for (const bot of BLOCKED_BOTS) {
    if (ua.includes(bot)) {
      return new NextResponse(null, { status: 403 });
    }
  }

  if (appliesLegacyMiddleware(pathname)) {
    const session = await auth.api.getSession({ headers: request.headers });
    const isLoggedIn = !!session;

    if (
      isAdminPath(pathname) &&
      (!isLoggedIn || session.user.role !== "admin")
    ) {
      const url = new URL("/login", request.url);
      url.searchParams.set("redirect", pathname);
      return NextResponse.redirect(url);
    }

    if (isProtectedPath(pathname) && !isLoggedIn) {
      const url = new URL("/login", request.url);
      url.searchParams.set("redirect", pathname);
      return NextResponse.redirect(url);
    }

    if (isAuthPath(pathname) && isLoggedIn) {
      const redirect = request.nextUrl.searchParams.get("redirect") || "/home";
      return NextResponse.redirect(new URL(redirect, request.url));
    }

    const nonce = crypto.randomUUID();
    const response = NextResponse.next();
    const csp = [
      "default-src 'self'",
      `script-src 'self' 'nonce-${nonce}' https://www.youtube.com https://pagead2.googlesyndication.com https://*.vercel-insights.com`,
      `style-src 'self' 'nonce-${nonce}'`,
      "img-src 'self' data: blob: https:",
      "media-src https: blob:",
      "connect-src 'self' https: wss:",
      "font-src 'self' data:",
      "frame-src https://www.youtube.com",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; ");

    response.headers.set("Content-Security-Policy", csp);
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    response.headers.set(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=()",
    );
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload",
    );
    response.headers.set("X-Nonce", nonce);
    response.headers.set("x-response-time", Date.now().toString());
    return response;
  }

  const response = NextResponse.next();
  response.headers.set("x-response-time", Date.now().toString());
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
