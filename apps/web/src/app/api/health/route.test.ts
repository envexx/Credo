import { describe, expect, it } from "vitest";
import { health } from "./route";

describe("web health", () => {
  it("reports database reachability without secrets", async () => {
    const result = await health({
      $queryRawUnsafe: async () => [{ ok: 1 }],
      verificationJob: { count: async ({ where }: any) => where.status === "TERMINAL_FAILED" ? 1 : where.updatedAt ? 0 : 2, findFirst: async () => ({ updatedAt: new Date("2026-08-21T00:00:00Z") }) },
      settlement: { findFirst: async () => ({ finalizedAt: new Date("2026-08-21T00:30:00Z") }) },
      workerHeartbeat: { findFirst: async () => ({ heartbeatAt: new Date("2026-08-21T00:59:30Z") }) },
    }, 3_000, new Date("2026-08-21T01:00:00Z"));
    expect(result).toEqual({ status: "ok", database: "ok", worker: "healthy", workerHeartbeatAt: "2026-08-21T00:59:30.000Z", activeVerificationJobs: 2, stalledVerificationJobs: 0, terminalFailures: 1, lastSuccessfulProofSubmissionAt: "2026-08-21T00:00:00.000Z", lastFinalizedSettlementAt: "2026-08-21T00:30:00.000Z" });
    expect(JSON.stringify(result)).not.toMatch(/private|secret|rpc/i);
  });

  it("fails fast when the database stalls", async () => {
    const stalled = new Promise<never>(() => undefined);
    await expect(health({
      $queryRawUnsafe: () => stalled,
      verificationJob: { count: async () => 0, findFirst: async () => null },
      settlement: { findFirst: async () => null },
      workerHeartbeat: { findFirst: async () => null },
    }, 5)).rejects.toThrow("health timeout");
  });

  it("reports a stale worker and stuck backlog as degraded", async () => {
    const result = await health({ $queryRawUnsafe: async () => [], verificationJob: { count: async ({ where }: any) => where.updatedAt ? 1 : 0, findFirst: async () => null }, settlement: { findFirst: async () => null }, workerHeartbeat: { findFirst: async () => ({ heartbeatAt: new Date("2026-08-21T00:00:00Z") }) } }, 3_000, new Date("2026-08-21T01:00:00Z"));
    expect(result).toMatchObject({ status: "degraded", worker: "stale", stalledVerificationJobs: 1 });
  });
});
