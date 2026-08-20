import { Badge, Card, ProofTimeline, Table } from "@proofpay/ui";

const metrics = [
  ["Settled this month", "$184,240", "+12.4%"],
  ["Awaiting proof", "$8,410", "3 items"],
  ["Reconciled", "98.7%", "automatic"],
];

export default function OverviewPage() {
  return (
    <main className="dashboard">
      <header className="page-heading"><div><p className="eyebrow">OPERATIONS / OVERVIEW</p><h1>Settlement control room</h1><p>One operational truth from source transaction to accounting entry.</p></div><Badge tone="success">Systems nominal</Badge></header>
      <div className="metric-grid">{metrics.map(([label, value, note]) => <Card key={label}><small>{label}</small><strong>{value}</strong><span>{note}</span></Card>)}</div>
      <div className="dashboard-grid">
        <Card className="proof-card"><div className="card-heading"><div><p className="eyebrow">LIVE PROOF</p><h2>Invoice #INV-2048</h2></div><Badge tone="warning">Finalizing</Badge></div><ProofTimeline current={4} /></Card>
        <Card><p className="eyebrow">FINALITY HEALTH</p><div className="health-score">99.98<small>%</small></div><p className="muted">Attestcoin continuity and Creditcoin settlement are healthy.</p></Card>
      </div>
      <Card><div className="card-heading"><div><p className="eyebrow">RECENT ACTIVITY</p><h2>Operational ledger</h2></div><a href="/ledger">View ledger →</a></div><Table><thead><tr><th>Reference</th><th>Workflow</th><th>Amount</th><th>Status</th></tr></thead><tbody><tr><td>INV-2048</td><td>Invoice</td><td>$12,800</td><td><Badge tone="warning">Finalizing</Badge></td></tr><tr><td>PAY-0826</td><td>Payroll</td><td>$48,320</td><td><Badge tone="success">Settled</Badge></td></tr><tr><td>REC-1182</td><td>Reconciliation</td><td>$7,450</td><td><Badge tone="success">Matched</Badge></td></tr></tbody></Table></Card>
    </main>
  );
}
