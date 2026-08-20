"use client";
import { Badge, Card, Table } from "@proofpay/ui";
import { useEffect, useState } from "react";
type PayRun = { id: string; totalAmountAtomic: string; status: string; items: unknown[] };
export default function PayrollPage() {
  const [payRuns, setPayRuns] = useState<PayRun[]>([]); const [error, setError] = useState("");
  useEffect(() => { fetch("/api/payruns").then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body.error); setPayRuns(body.payRuns); }).catch((reason) => setError(reason.message)); }, []);
  return <main className="dashboard"><header className="page-heading"><div><p className="eyebrow">OPERATIONS / PAYROLL</p><h1>Payroll</h1></div><a className="button" href="/payroll/new">New pay run</a></header>{error && <p role="alert">{error}</p>}<Card><Table><thead><tr><th>Pay run</th><th>Recipients</th><th>Total (atomic)</th><th>Status</th></tr></thead><tbody>{payRuns.map((payRun) => <tr key={payRun.id}><td><a href={`/payroll/${payRun.id}`}>{payRun.id.slice(0, 8)}</a></td><td>{payRun.items.length}</td><td>{payRun.totalAmountAtomic}</td><td><Badge tone={payRun.status === "SETTLED" ? "success" : "neutral"}>{payRun.status}</Badge></td></tr>)}</tbody></Table>{!payRuns.length && !error && <p className="muted">No pay runs yet.</p>}</Card></main>;
}
