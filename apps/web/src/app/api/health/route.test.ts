import { describe, expect, it } from "vitest";
import { health } from "./route";

describe("web health", () => {
  it("reports database reachability without secrets", async () => {
    const result = await health({
      $queryRawUnsafe: async () => [{ ok: 1 }],
      verificationJob: { count: async ({ where }: any) => where.status === "TERMINAL_FAILED" ? 1 : 2, findFirst: async () => ({ updatedAt: new Date("2026-08-21T00:00:00Z") }) },
      settlement: { findFirst: async () => ({ finalizedAt: new Date("2026-08-21T00:30:00Z") }) },
    });
    expect(result).toEqual({ status: "ok", database: "ok", activeVerificationJobs: 2, terminalFailures: 1, lastSuccessfulProofSubmissionAt: "2026-08-21T00:00:00.000Z", lastFinalizedSettlementAt: "2026-08-21T00:30:00.000Z" });
    expect(JSON.stringify(result)).not.toMatch(/private|secret|rpc/i);
  });
});
