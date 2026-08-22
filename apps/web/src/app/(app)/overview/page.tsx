"use client";

import { Badge, ButtonLink, Card, Table } from "@credo/ui";
import { useEffect, useState } from "react";

type Obligation = { id: string; status: string; amountAtomic?: string; totalAmountAtomic?: string; createdAt: string };
type Overview = { invoices: Obligation[]; payRuns: Obligation[]; exceptions: { id: string; code: string; resolvedAt?: string | null }[]; healthy: boolean; worker: string; stalledJobs: number };

export function summarize(data: Overview) {
  const obligations = [...data.invoices.map((item) => ({ ...item, kind: "Invoice" })), ...data.payRuns.map((item) => ({ ...item, kind: "Payroll" }))];
  return { obligations, settled: obligations.filter((item) => item.status === "SETTLED").length, unresolved: data.exceptions.filter((item) => !item.resolvedAt).length };
}

export default function OverviewPage() {
  const [data, setData] = useState<Overview>();
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([fetch("/api/invoices"), fetch("/api/payruns"), fetch("/api/reconciliation"), fetch("/api/health")])
      .then(async ([invoices, payRuns, exceptions, health]) => {
        if ([invoices, payRuns, exceptions].some((response) => !response.ok)) throw new Error("Connect wallet to load workspace activity.");
        const healthBody = await health.json();
        setData({ invoices: (await invoices.json()).invoices, payRuns: (await payRuns.json()).payRuns, exceptions: (await exceptions.json()).exceptions, healthy: health.ok && healthBody.status === "ok", worker: healthBody.worker ?? "missing", stalledJobs: healthBody.stalledVerificationJobs ?? 0 });
      })
      .catch((reason) => setError(reason.message));
  }, []);
  const summary = data && summarize(data);
  const recent = summary?.obligations.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 5) ?? [];

  return <main className="dashboard" id="main-content">
    <header className="page-heading"><div><p className="eyebrow">CREDITCOIN SETTLEMENT / OVERVIEW</p><h1>Verifiable operations</h1><p>Source payments, proof state, Creditcoin finality, and accounting in one workspace.</p></div><ButtonLink href="/invoices/new">Create invoice <span aria-hidden="true">+</span></ButtonLink></header>
    {error && <p role="alert">{error}</p>}
    <div className="metric-grid">
      <Card><div><small>OBLIGATIONS</small><Badge>Workspace</Badge></div><strong>{summary?.obligations.length ?? "—"}</strong><p>Invoices and payroll batches created by this organization.</p></Card>
      <Card><div><small>FINALIZED</small><Badge tone="success">Onchain</Badge></div><strong>{summary?.settled ?? "—"}</strong><p>Obligations with finalized settlement and accounting evidence.</p></Card>
      <Card><div><small>OPEN EXCEPTIONS</small><Badge tone={summary?.unresolved ? "danger" : "success"}>Reconciliation</Badge></div><strong>{summary?.unresolved ?? "—"}</strong><p>Items requiring operational review.</p></Card>
    </div>
    <div className="dashboard-grid">
      <Card className="proof-card"><div className="card-heading"><div><p className="eyebrow">SETTLEMENT COVERAGE</p><h2>{summary?.settled ?? 0} of {summary?.obligations.length ?? 0} finalized</h2></div><Badge tone={summary?.settled ? "success" : "neutral"}>{summary?.settled ? "Active" : "Waiting"}</Badge></div><p>No demo totals: this view is calculated from the connected organization.</p></Card>
      <Card className="network-card"><div className="card-heading"><p className="eyebrow">PROOF PIPELINE</p><span className="live-dot" aria-hidden="true" /></div><div className="network-ring"><strong>{data?.healthy ? "OK" : "—"}</strong><span>PROOF +<br />SETTLEMENT</span></div><dl><div><dt>Attestcoin worker</dt><dd>{data?.worker ?? "checking"}</dd></div><div><dt>Stalled proofs</dt><dd>{data?.stalledJobs ?? "—"}</dd></div><div><dt>Creditcoin authority</dt><dd>{data ? "connected" : "checking"}</dd></div></dl></Card>
    </div>
    <Card className="activity-card"><div className="card-heading"><div><p className="eyebrow">WORKSPACE ACTIVITY</p><h2>Recent obligations</h2></div><a href="/ledger">Open ledger <span aria-hidden="true">↗</span></a></div><Table><thead><tr><th>Reference</th><th>Workflow</th><th>Atomic amount</th><th>Created</th><th>Status</th></tr></thead><tbody>{recent.map((item) => <tr key={item.id}><td><strong>{item.id.slice(0, 12)}</strong></td><td>{item.kind}</td><td>{item.amountAtomic ?? item.totalAmountAtomic}</td><td>{new Date(item.createdAt).toLocaleDateString()}</td><td><Badge tone={item.status === "SETTLED" ? "success" : "neutral"}>{item.status}</Badge></td></tr>)}</tbody></Table>{data && recent.length === 0 && <p className="muted">No obligations yet. Create the first invoice or payroll batch.</p>}</Card>
  </main>;
}
