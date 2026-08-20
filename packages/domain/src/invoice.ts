export type InvoiceStatus = "DRAFT" | "OPEN" | "PROOF_PENDING" | "SETTLED" | "EXPIRED" | "VOID";

const transitions: Record<InvoiceStatus, readonly InvoiceStatus[]> = {
  DRAFT: ["OPEN", "VOID"],
  OPEN: ["PROOF_PENDING", "EXPIRED", "VOID"],
  PROOF_PENDING: ["OPEN", "SETTLED"],
  SETTLED: [],
  EXPIRED: [],
  VOID: [],
};

export function transitionInvoice(from: InvoiceStatus, to: InvoiceStatus): InvoiceStatus {
  if (!transitions[from].includes(to)) throw new Error(`Invalid invoice transition: ${from} -> ${to}`);
  return to;
}
