export type AtomicAmount = bigint;

export function nonNegativeAtomic(amount: bigint): AtomicAmount {
  if (typeof amount !== "bigint") throw new Error("Atomic amount must be bigint");
  if (amount < 0n) throw new Error("Atomic amount must be non-negative");
  return amount;
}
