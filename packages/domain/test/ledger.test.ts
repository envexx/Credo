import { describe, expect, it } from "vitest";
import { balancedJournal } from "../src/ledger";

describe("balancedJournal", () => {
  it("returns an immutable copy of a balanced two-line journal", () => {
    const journal = balancedJournal([
      { account: "Accounts Receivable", side: "credit", amountAtomic: 500n },
      { account: "Stablecoin Clearing", side: "debit", amountAtomic: 500n },
    ]);

    expect(journal).toEqual([
      { account: "Accounts Receivable", side: "credit", amountAtomic: 500n },
      { account: "Stablecoin Clearing", side: "debit", amountAtomic: 500n },
    ]);
    expect(Object.isFrozen(journal)).toBe(true);
    expect(Object.isFrozen(journal[0])).toBe(true);
  });

  it("requires at least two positive lines", () => {
    expect(() => balancedJournal([{ account: "AR", side: "debit", amountAtomic: 500n }])).toThrow(
      "Journal requires at least two lines",
    );
    expect(() =>
      balancedJournal([
        { account: "AR", side: "debit", amountAtomic: 0n },
        { account: "Clearing", side: "credit", amountAtomic: 0n },
      ]),
    ).toThrow("Journal line amount must be positive");
    expect(() =>
      balancedJournal([
        { account: "AR", side: "debit", amountAtomic: -1n },
        { account: "Clearing", side: "credit", amountAtomic: 1n },
      ]),
    ).toThrow("Journal line amount must be positive");
  });

  it("rejects an unbalanced journal", () => {
    expect(() =>
      balancedJournal([
        { account: "AR", side: "credit", amountAtomic: 500n },
        { account: "Clearing", side: "debit", amountAtomic: 499n },
      ]),
    ).toThrow("Journal is not balanced");
  });

  it("rejects malformed journal sides", () => {
    const malformedLines = [
      { account: "AR", side: "refund", amountAtomic: 500n },
      { account: "Clearing", side: "debit", amountAtomic: 500n },
    ] as unknown as Parameters<typeof balancedJournal>[0];

    expect(() => balancedJournal(malformedLines)).toThrow("Journal side must be debit or credit");
  });
});
