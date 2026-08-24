import { describe, expect, it } from "vitest";
import { GET, OPTIONS } from "./route";

describe("public evidence API index", () => {
  it("describes usage and fields without secrets", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("cache-control")).toContain("public");
    const body = await response.json();
    expect(body.name).toBe("Credo public evidence API");
    expect(body.usage.path).toBe("/api/public/evidence/:publicToken");
    expect(body.fields).toContain("ledger");
    expect(body.fields).toContain("eligibility");
    expect(JSON.stringify(body)).not.toMatch(/secret|private key|DATABASE_URL/i);
  });

  it("answers CORS preflight with permissive headers", async () => {
    const response = await OPTIONS();
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("access-control-allow-methods")).toContain("GET");
    expect(response.headers.get("access-control-max-age")).toBe("86400");
  });
});
