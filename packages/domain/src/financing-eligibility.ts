const TX_HASH = /^0x[0-9a-f]{64}$/i;

export type FinancingIneligibilityReason =
  | "MISSING_EVIDENCE_TOKEN"
  | "UNSUPPORTED_SCHEMA"
  | "WRONG_OBLIGATION_KIND"
  | "NOT_SETTLED"
  | "UNSUPPORTED_VERIFICATION"
  | "MALFORMED_SOURCE_TX_HASH"
  | "MALFORMED_CREDITCOIN_TX_HASH"
  | "INVALID_AMOUNT"
  | "LEDGER_NOT_POSTED"
  | "LEDGER_NOT_BALANCED";

export type FinancingEligibility =
  | { decision: "ELIGIBLE_FOR_FINANCING"; evidenceToken: string; reasonCodes: [] }
  | { decision: "INELIGIBLE"; evidenceToken?: string; reasonCodes: FinancingIneligibilityReason[] };

type RecordValue = Record<string, unknown>;

const record = (value: unknown): RecordValue =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as RecordValue) : {};

const positiveInteger = (value: unknown) =>
  typeof value === "string" && /^[0-9]+$/.test(value) && BigInt(value) > 0n;

export function financingEligibility(input: unknown): FinancingEligibility {
  const evidence = record(input);
  const verification = record(evidence.verification);
  const ledger = record(evidence.ledger);
  const reasonCodes: FinancingIneligibilityReason[] = [];

  if (typeof evidence.publicToken !== "string" || evidence.publicToken.length === 0) reasonCodes.push("MISSING_EVIDENCE_TOKEN");
  if (evidence.schemaVersion !== "1.0") reasonCodes.push("UNSUPPORTED_SCHEMA");
  if (evidence.obligationKind !== "INVOICE") reasonCodes.push("WRONG_OBLIGATION_KIND");
  if (evidence.status !== "SETTLED") reasonCodes.push("NOT_SETTLED");
  if (verification.mechanism !== "attestcoin-usc-v2") reasonCodes.push("UNSUPPORTED_VERIFICATION");
  if (typeof evidence.sourceTxHash !== "string" || !TX_HASH.test(evidence.sourceTxHash)) reasonCodes.push("MALFORMED_SOURCE_TX_HASH");
  if (typeof evidence.creditcoinTxHash !== "string" || !TX_HASH.test(evidence.creditcoinTxHash)) reasonCodes.push("MALFORMED_CREDITCOIN_TX_HASH");
  if (!positiveInteger(evidence.amountAtomic)) reasonCodes.push("INVALID_AMOUNT");
  if (ledger.posted !== true) reasonCodes.push("LEDGER_NOT_POSTED");

  const debit = ledger.debitTotalAtomic;
  const credit = ledger.creditTotalAtomic;
  if (ledger.balanced !== true || !positiveInteger(debit) || debit !== credit) reasonCodes.push("LEDGER_NOT_BALANCED");

  const evidenceToken = typeof evidence.publicToken === "string" && evidence.publicToken.length > 0 ? evidence.publicToken : undefined;
  return reasonCodes.length === 0
    ? { decision: "ELIGIBLE_FOR_FINANCING", evidenceToken: evidenceToken!, reasonCodes: [] }
    : { decision: "INELIGIBLE", ...(evidenceToken ? { evidenceToken } : {}), reasonCodes };
}
