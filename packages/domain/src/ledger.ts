import type { AtomicAmount } from "./money.js";

export type JournalSide = "debit" | "credit";

export type JournalLine = Readonly<{
  account: string;
  side: JournalSide;
  amountAtomic: AtomicAmount;
}>;

export function balancedJournal(lines: readonly JournalLine[]): readonly JournalLine[] {
  if (lines.length < 2) throw new Error("Journal requires at least two lines");

  let debits = 0n;
  let credits = 0n;
  const normalized = lines.map(({ account, side, amountAtomic }) => {
    if (side !== "debit" && side !== "credit") {
      throw new Error("Journal side must be debit or credit");
    }
    if (amountAtomic <= 0n) throw new Error("Journal line amount must be positive");
    if (side === "debit") debits += amountAtomic;
    else credits += amountAtomic;
    return Object.freeze({ account, side, amountAtomic });
  });

  if (debits !== credits) throw new Error("Journal is not balanced");
  return Object.freeze(normalized);
}
