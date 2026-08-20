export type AtomicAmount = bigint;

export function nonNegativeAtomic(amount: bigint): AtomicAmount {
  if (amount < 0n) throw new Error("Atomic amount must be non-negative");
  return amount;
}
