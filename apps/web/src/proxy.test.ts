import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { proxy, resetRateLimitsForTest } from "./proxy";

const origin = "https://staging.proofpay.example";
const request = (path: string, method = "POST", requestOrigin = origin) => new NextRequest(`${origin}${path}`, { method, headers: { origin: requestOrigin, "x-forwarded-for": "203.0.113.1" } });

describe("API boundary", () => {
  beforeEach(() => { process.env.AUTH_ORIGIN = origin; resetRateLimitsForTest(); });

  it("rejects cross-origin writes and permits same-origin writes", () => {
    expect(proxy(request("/api/invoices", "POST", "https://evil.example")).status).toBe(403);
    expect(proxy(request("/api/invoices")).status).toBe(200);
  });

  it("rate limits authentication attempts per client and route", () => {
    for (let attempt = 0; attempt < 10; attempt += 1) expect(proxy(request("/api/auth/challenge")).status).toBe(200);
    const blocked = proxy(request("/api/auth/challenge"));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("60");
  });
});
