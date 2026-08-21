import { describe, expect, it } from "vitest";
import { summarize } from "./page";

describe("workspace overview", () => {
  it("derives metrics only from organization data", () => {
    const result = summarize({
      invoices: [{ id: "invoice", status: "SETTLED", amountAtomic: "10", createdAt: "2026-08-21T00:00:00Z" }],
      payRuns: [{ id: "payrun", status: "APPROVED", totalAmountAtomic: "20", createdAt: "2026-08-21T01:00:00Z" }],
      exceptions: [{ id: "open", code: "UNDERPAID", resolvedAt: null }, { id: "closed", code: "NO_MATCH", resolvedAt: "2026-08-21T02:00:00Z" }],
      healthy: true,
      worker: "healthy",
      stalledJobs: 0,
    });
    expect(result).toMatchObject({ settled: 1, unresolved: 1 });
    expect(result.obligations).toHaveLength(2);
  });
});
