import { describe, expect, it } from "vitest";
import { transitionPayRun } from "../src/payroll";

describe("transitionPayRun", () => {
  it("allows the documented payroll lifecycle", () => {
    expect(transitionPayRun("DRAFT", "APPROVED")).toBe("APPROVED");
    expect(transitionPayRun("APPROVED", "PROOF_PENDING")).toBe("PROOF_PENDING");
    expect(transitionPayRun("PROOF_PENDING", "SETTLED")).toBe("SETTLED");
    expect(transitionPayRun("PROOF_PENDING", "FAILED")).toBe("FAILED");
  });

  it("rejects invalid and terminal payroll transitions", () => {
    expect(() => transitionPayRun("DRAFT", "SETTLED")).toThrow("Invalid pay run transition");
    expect(() => transitionPayRun("SETTLED", "DRAFT")).toThrow("Invalid pay run transition");
    expect(() => transitionPayRun("FAILED", "APPROVED")).toThrow("Invalid pay run transition");
  });
});
