import { describe, expect, it } from "vitest";
import { transitionInvoice } from "../src/invoice";

describe("transitionInvoice", () => {
  it("allows the documented invoice lifecycle", () => {
    expect(transitionInvoice("DRAFT", "OPEN")).toBe("OPEN");
    expect(transitionInvoice("OPEN", "PROOF_PENDING")).toBe("PROOF_PENDING");
    expect(transitionInvoice("PROOF_PENDING", "SETTLED")).toBe("SETTLED");
    expect(transitionInvoice("PROOF_PENDING", "OPEN")).toBe("OPEN");
    expect(transitionInvoice("OPEN", "EXPIRED")).toBe("EXPIRED");
    expect(transitionInvoice("DRAFT", "VOID")).toBe("VOID");
  });

  it("rejects invalid and terminal invoice transitions", () => {
    expect(() => transitionInvoice("DRAFT", "SETTLED")).toThrow("Invalid invoice transition");
    expect(() => transitionInvoice("SETTLED", "OPEN")).toThrow("Invalid invoice transition");
    expect(() => transitionInvoice("EXPIRED", "OPEN")).toThrow("Invalid invoice transition");
    expect(() => transitionInvoice("VOID", "OPEN")).toThrow("Invalid invoice transition");
  });
});
