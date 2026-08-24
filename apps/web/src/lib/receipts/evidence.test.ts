import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { findPublicEvidence } from "./evidence";

const token = "d9428888-122b-4c36-920f-55f5b5f2c169";
const row = {
  publicToken: token,
  obligationKind: "INVOICE",
  token: "0x1c7d4b1916d84229c3253c990fcbf61f1d094624",
  amountAtomic: 5_000_000n,
  sourceChainKey: 11155111n,
  sourceTxHash: `0x${"1".repeat(64)}`,
  creditcoinTxHash: `0x${"2".repeat(64)}`,
  finalizedAt: new Date("2026-08-21T00:00:00Z"),
  organizationId: "private-tenant",
  journalEntry: {
    lines: [
      { side: "DEBIT", amountAtomic: 5_000_000n, account: { type: "ASSET" } },
      { side: "CREDIT", amountAtomic: 5_000_000n, account: { type: "REVENUE" } },
    ],
  },
};

describe("public evidence", () => {
  it("rejects guessable IDs before querying", async () => {
    const findUnique = vi.fn();
    expect(await findPublicEvidence({ settlement: { findUnique } } as unknown as PrismaClient, "tenant-1")).toBeNull();
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("returns machine-readable evidence with a balanced ledger and no private fields", async () => {
    const findUnique = vi.fn().mockResolvedValue(row);
    const evidence = await findPublicEvidence({ settlement: { findUnique } } as unknown as PrismaClient, token);
    expect(evidence).not.toBeNull();
    expect(evidence!.publicToken).toBe(token);
    expect(evidence!.status).toBe("SETTLED");
    expect(evidence!.ledger).toEqual({
      posted: true,
      balanced: true,
      debitTotalAtomic: "5000000",
      creditTotalAtomic: "5000000",
      lines: [
        { accountType: "ASSET", side: "DEBIT", amountAtomic: "5000000" },
        { accountType: "REVENUE", side: "CREDIT", amountAtomic: "5000000" },
      ],
    });
    expect(evidence!.verification).toEqual({ mechanism: "attestcoin-usc-v2", nativeVerifier: "0x0FD2" });
    expect(evidence!.eligibility).toEqual({ decision: "ELIGIBLE_FOR_FINANCING", evidenceToken: token, reasonCodes: [] });
    expect(evidence!.links.sourceExplorer).toContain(`0x${"1".repeat(64)}`);
    expect(evidence!.links.creditcoinExplorer).toContain(`0x${"2".repeat(64)}`);
    // No private tenant fields leak into the public payload.
    expect(JSON.stringify(evidence)).not.toContain("private-tenant");
    expect(JSON.stringify(evidence)).not.toContain("organizationId");
  });

  it("reports an unbalanced journal when lines do not match", async () => {
    const unbalanced = {
      ...row,
      journalEntry: { lines: [{ side: "DEBIT", amountAtomic: 5_000_000n, account: { type: "ASSET" } }] },
    };
    const findUnique = vi.fn().mockResolvedValue(unbalanced);
    const evidence = await findPublicEvidence({ settlement: { findUnique } } as unknown as PrismaClient, token);
    expect(evidence!.ledger.balanced).toBe(false);
    expect(evidence!.ledger.debitTotalAtomic).toBe("5000000");
    expect(evidence!.ledger.creditTotalAtomic).toBe("0");
    expect(evidence!.eligibility).toMatchObject({ decision: "INELIGIBLE", reasonCodes: ["LEDGER_NOT_BALANCED"] });
  });

  it("returns null when the token has no settlement", async () => {
    const findUnique = vi.fn().mockResolvedValue(null);
    expect(await findPublicEvidence({ settlement: { findUnique } } as unknown as PrismaClient, token)).toBeNull();
  });
});
