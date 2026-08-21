"use client";

import { Button, Card } from "@proofpay/ui";
import { useEffect, useState, type FormEvent } from "react";

type Obligation = { kind: "invoices" | "payruns"; id: string; label: string };

export function CapturePaymentForm({ sourceChainKey, sourceTxHash }: { sourceChainKey: string; sourceTxHash: string }) {
  const [obligations, setObligations] = useState<Obligation[]>([]); const [status, setStatus] = useState("Loading open obligations…");
  useEffect(() => {
    Promise.all([fetch("/api/invoices"), fetch("/api/payruns")]).then(async ([invoiceResponse, payrollResponse]) => {
      if (invoiceResponse.status === 401 || payrollResponse.status === 401) throw new Error("Connect and sign in with your wallet first.");
      const [invoiceBody, payrollBody] = await Promise.all([invoiceResponse.json(), payrollResponse.json()]);
      if (!invoiceResponse.ok || !payrollResponse.ok) throw new Error(invoiceBody.error ?? payrollBody.error ?? "Unable to load obligations");
      const items: Obligation[] = [
        ...invoiceBody.invoices.filter((item: { status: string }) => item.status === "OPEN").map((item: { id: string; amountAtomic: string }) => ({ kind: "invoices" as const, id: item.id, label: `Invoice · ${item.amountAtomic} atomic units` })),
        ...payrollBody.payRuns.filter((item: { status: string }) => item.status === "APPROVED").map((item: { id: string; totalAmountAtomic: string }) => ({ kind: "payruns" as const, id: item.id, label: `Payroll · ${item.totalAmountAtomic} atomic units` })),
      ];
      setObligations(items); setStatus(items.length ? "Choose the obligation paid by this transaction." : "No payable obligations found.");
    }).catch((error) => setStatus(error.message));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const obligation = obligations[Number(new FormData(event.currentTarget).get("obligation"))]; if (!obligation) return;
    setStatus("Submitting payment proof…");
    const response = await fetch(`/api/${obligation.kind}/${obligation.id}/submit-payment`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sourceChainKey, sourceTxHash, idempotencyKey: `capture:${sourceChainKey}:${sourceTxHash}` }) });
    const body = await response.json(); if (!response.ok) return setStatus(body.error ?? "Proof submission failed");
    location.href = `/${obligation.kind === "invoices" ? "invoices" : "payroll"}/${obligation.id}`;
  }

  return <Card><p role="status">{status}</p><dl className="invoice-facts"><div><dt>Source transaction</dt><dd><code>{sourceTxHash}</code></dd></div></dl>{obligations.length > 0 && <form className="operation-form" onSubmit={submit}><label>Match obligation<select required name="obligation" defaultValue=""><option value="" disabled>Select invoice or payroll</option>{obligations.map((item, index) => <option value={index} key={`${item.kind}:${item.id}`}>{item.label}</option>)}</select></label><Button type="submit">Verify with ProofPay</Button></form>}</Card>;
}
