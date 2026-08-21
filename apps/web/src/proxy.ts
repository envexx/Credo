import { NextRequest, NextResponse } from "next/server";

const buckets = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 60_000;
const MAX_AUTH_REQUESTS = 10;

function clientKey(request: NextRequest) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

function rateLimited(request: NextRequest, now = Date.now()) {
  if (!request.nextUrl.pathname.startsWith("/api/auth/")) return false;
  const key = `${clientKey(request)}:${request.nextUrl.pathname}`;
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  current.count += 1;
  return current.count > MAX_AUTH_REQUESTS;
}

export function proxy(request: NextRequest) {
  if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const expectedOrigin = process.env.AUTH_ORIGIN;
    if (!expectedOrigin || request.headers.get("origin") !== expectedOrigin) {
      return NextResponse.json({ error: "Invalid request origin" }, { status: 403 });
    }
  }
  // ponytail: process-local limiter is correct for one staging instance; replace with an edge/shared limiter before horizontal scaling.
  if (rateLimited(request)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: { "retry-after": "60" } });
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };

export function resetRateLimitsForTest() {
  buckets.clear();
}
