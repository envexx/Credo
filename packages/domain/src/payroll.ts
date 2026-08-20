export type PayRunStatus = "DRAFT" | "APPROVED" | "PROOF_PENDING" | "SETTLED" | "FAILED";

const transitions: Record<PayRunStatus, readonly PayRunStatus[]> = {
  DRAFT: ["APPROVED"],
  APPROVED: ["PROOF_PENDING"],
  PROOF_PENDING: ["SETTLED", "FAILED"],
  SETTLED: [],
  FAILED: [],
};

export function transitionPayRun(from: PayRunStatus, to: PayRunStatus): PayRunStatus {
  if (!transitions[from].includes(to)) throw new Error(`Invalid pay run transition: ${from} -> ${to}`);
  return to;
}
