import { describe, expect, it } from "vitest";
import { reconcileTransfer } from "../src/reconciliation";

const expected = { token: "0xToken", receiver: "0xReceiver", amountAtomic: 500n };

describe("reconcileTransfer", () => {
  it("normalizes addresses and settles an exact payment", () => {
    expect(reconcileTransfer(expected, { token: "0xtoken", receiver: "0xreceiver", amountAtomic: 500n })).toEqual({
      kind: "settled",
      settledAtomic: 500n,
      excessAtomic: 0n,
    });
  });

  it("reports token mismatch before a receiver mismatch", () => {
    expect(reconcileTransfer(expected, { token: "0xWrong", receiver: "0xWrong", amountAtomic: 500n })).toEqual({
      kind: "exception",
      code: "WRONG_TOKEN",
    });
  });

  it("reports a receiver mismatch after a matching token", () => {
    expect(reconcileTransfer(expected, { token: "0xtoken", receiver: "0xWrong", amountAtomic: 500n })).toEqual({
      kind: "exception",
      code: "WRONG_RECEIVER",
    });
  });

  it("does not settle an underpayment", () => {
    expect(reconcileTransfer(expected, { token: "0xtoken", receiver: "0xreceiver", amountAtomic: 499n })).toEqual({
      kind: "exception",
      code: "UNDERPAID",
      differenceAtomic: -1n,
    });
  });

  it("records overpayment without changing the expected settlement", () => {
    expect(reconcileTransfer(expected, { token: "0xtoken", receiver: "0xreceiver", amountAtomic: 525n })).toEqual({
      kind: "settled",
      settledAtomic: 500n,
      excessAtomic: 25n,
    });
  });

  it("rejects negative amounts", () => {
    expect(() => reconcileTransfer(expected, { token: "0xtoken", receiver: "0xreceiver", amountAtomic: -1n })).toThrow(
      "Atomic amount must be non-negative",
    );
  });
});
