import { nonNegativeAtomic, type AtomicAmount } from "./money.js";

export type SettlementExpectation = Readonly<{
  token: string;
  receiver: string;
  amountAtomic: AtomicAmount;
}>;

export type Transfer = Readonly<{
  token: string;
  receiver: string;
  amountAtomic: AtomicAmount;
}>;

export type ReconciliationResult =
  | Readonly<{ kind: "exception"; code: "WRONG_TOKEN" | "WRONG_RECEIVER" }>
  | Readonly<{ kind: "exception"; code: "UNDERPAID"; differenceAtomic: bigint }>
  | Readonly<{ kind: "settled"; settledAtomic: AtomicAmount; excessAtomic: AtomicAmount }>;

export function reconcileTransfer(expected: SettlementExpectation, actual: Transfer): ReconciliationResult {
  nonNegativeAtomic(expected.amountAtomic);
  nonNegativeAtomic(actual.amountAtomic);
  if (actual.token.toLowerCase() !== expected.token.toLowerCase()) return { kind: "exception", code: "WRONG_TOKEN" };
  if (actual.receiver.toLowerCase() !== expected.receiver.toLowerCase()) return { kind: "exception", code: "WRONG_RECEIVER" };

  const differenceAtomic = actual.amountAtomic - expected.amountAtomic;
  if (differenceAtomic < 0n) return { kind: "exception", code: "UNDERPAID", differenceAtomic };
  return { kind: "settled", settledAtomic: expected.amountAtomic, excessAtomic: differenceAtomic };
}
