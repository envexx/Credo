import { describe, expect, it } from "vitest";
import { health } from "./route";

describe("web health", () => {
  it("reports database reachability without secrets", async () => {
    const result = await health({
      $queryRawUnsafe: async () => [{ ok: 1 }],
      verificationJob: { findFirst: async () => ({ updatedAt: new Date("2026-08-21T00:00:00Z") }) },
    });
    expect(result).toEqual({ status: "ok", database: "ok", lastIndexedCreditcoinBlock: null, lastSuccessfulProofSubmissionAt: "2026-08-21T00:00:00.000Z" });
    expect(JSON.stringify(result)).not.toMatch(/private|secret|rpc/i);
  });
});
