const ORIGIN = "http://localhost:3000";
const call = async (path, init) => {
  const response = await fetch(ORIGIN + path, { ...init, credentials: "include", headers: { "content-type": "application/json" } });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "ProofPay request failed");
  return body;
};

export async function obligations() {
  const [{ invoices }, { payRuns }, { organization }] = await Promise.all([
    call("/api/invoices"), call("/api/payruns"), call("/api/organizations/current")
  ]);
  return {
    organization,
    obligations: [
      ...invoices.filter((x) => ["OPEN", "PROOF_PENDING"].includes(x.status)).map((x) => ({ kind: "invoices", id: x.id, label: `Invoice · ${x.amountAtomic}` })),
      ...payRuns.filter((x) => ["APPROVED", "PROOF_PENDING"].includes(x.status)).map((x) => ({ kind: "payruns", id: x.id, label: `Payroll · ${x.totalAmountAtomic}` }))
    ]
  };
}

export const submit = (obligation, context) => call(`/api/${obligation.kind}/${obligation.id}/submit-payment`, {
  method: "POST",
  body: JSON.stringify({ ...context, idempotencyKey: `extension:${context.sourceChainKey}:${context.txHash}` })
});
export const proofUrl = (obligation) => `${ORIGIN}/${obligation.kind === "invoices" ? "invoices" : "payroll"}/${obligation.id}`;
