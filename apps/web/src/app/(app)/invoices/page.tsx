"use client";
import { Badge, Card, Table } from "@proofpay/ui";
import { useEffect, useState } from "react";
type Invoice = { id: string; amountAtomic: string; status: string; receiver: string };
export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]); const [error, setError] = useState("");
  useEffect(() => { fetch("/api/invoices").then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body.error); setInvoices(body.invoices); }).catch((reason) => setError(reason.message)); }, []);
  return <main className="dashboard"><header className="page-heading"><div><p className="eyebrow">OPERATIONS / INVOICES</p><h1>Invoices</h1></div><a className="button" href="/invoices/new">Create invoice</a></header>{error && <p role="alert">{error}</p>}<Card><Table><thead><tr><th>Invoice</th><th>Amount (atomic)</th><th>Receiver</th><th>Status</th></tr></thead><tbody>{invoices.map((invoice) => <tr key={invoice.id}><td><a href={`/invoices/${invoice.id}`}>{invoice.id.slice(0, 8)}</a></td><td>{invoice.amountAtomic}</td><td>{invoice.receiver.slice(0, 10)}…</td><td><Badge tone={invoice.status === "SETTLED" ? "success" : "neutral"}>{invoice.status}</Badge></td></tr>)}</tbody></Table>{!invoices.length && !error && <p className="muted">No invoices yet.</p>}</Card></main>;
}
