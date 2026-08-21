import { expect, it } from "vitest";
import { workerHealth } from "../src/health";

it("reports worker activity without configuration secrets", async () => {
  const result = await workerHealth({
    $queryRawUnsafe: async () => [{ ok: 1 }],
    verificationJob: { count: async ({ where }: any) => where.status === "TERMINAL_FAILED" ? 1 : where.updatedAt ? 0 : 2, findFirst: async () => ({ updatedAt: new Date("2026-08-21T01:00:00Z") }) },
    workerHeartbeat: { findFirst: async () => ({ heartbeatAt: new Date("2026-08-21T01:59:30Z") }) },
  } as never, new Date("2026-08-21T02:00:00Z"));
  expect(result).toEqual({ status: "ok", worker: "healthy", heartbeatAt: "2026-08-21T01:59:30.000Z", leasedJobs: 2, activeJobs: 2, stalledJobs: 0, terminalFailures: 1, lastSuccessfulProofSubmissionAt: "2026-08-21T01:00:00.000Z" });
  expect(JSON.stringify(result)).not.toMatch(/private|secret|rpc/i);
});
