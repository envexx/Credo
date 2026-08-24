import { describe, expect, it } from "vitest";
import { financingEligibility } from "../src/financing-eligibility";

const hash = `0x${"ab".repeat(32)}`;
const valid = {
  schemaVersion: "1.0",
  publicToken: "evidence-1",
  obligationKind: "INVOICE",
  status: "SETTLED",
  amountAtomic: "5000000",
  sourceTxHash: hash,
  creditcoinTxHash: hash,
  verification: { mechanism: "attestcoin-usc-v2" },
  ledger: { posted: true, balanced: true, debitTotalAtomic: "5000000", creditTotalAtomic: "5000000" },
};

describe("financingEligibility", () => {
  it("accepts settled invoice evidence with an independently balanced journal", () => {
    expect(financingEligibility(valid)).toEqual({
      decision: "ELIGIBLE_FOR_FINANCING",
      evidenceToken: "evidence-1",
      reasonCodes: [],
    });
  });

  it.each([
    ["missing evidence token", { publicToken: "" }, ["MISSING_EVIDENCE_TOKEN"]],
    ["unsupported schema", { schemaVersion: "2.0" }, ["UNSUPPORTED_SCHEMA"]],
    ["payroll evidence", { obligationKind: "PAY_RUN" }, ["WRONG_OBLIGATION_KIND"]],
    ["unsettled evidence", { status: "REJECTED" }, ["NOT_SETTLED"]],
    ["wrong verifier", { verification: { mechanism: "trusted-api" } }, ["UNSUPPORTED_VERIFICATION"]],
    ["malformed hashes", { sourceTxHash: "0x1", creditcoinTxHash: "0x2" }, ["MALFORMED_SOURCE_TX_HASH", "MALFORMED_CREDITCOIN_TX_HASH"]],
    ["zero amount", { amountAtomic: "0" }, ["INVALID_AMOUNT"]],
    ["missing journal", { ledger: { posted: false, balanced: false, debitTotalAtomic: "0", creditTotalAtomic: "0" } }, ["LEDGER_NOT_POSTED", "LEDGER_NOT_BALANCED"]],
    ["lying balance flag", { ledger: { posted: true, balanced: true, debitTotalAtomic: "5000000", creditTotalAtomic: "4999999" } }, ["LEDGER_NOT_BALANCED"]],
  ])("rejects %s", (_name, patch, reasonCodes) => {
    expect(financingEligibility({ ...valid, ...patch })).toMatchObject({ decision: "INELIGIBLE", reasonCodes });
  });
});
