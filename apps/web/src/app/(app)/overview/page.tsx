import { Badge, ButtonLink, Card, ProofTimeline, Table } from "@proofpay/ui";

const activities = [
  ["INV-LIVE-01", "Invoice", "20.00 USDC", "0x232c…f11c", "Settled"],
  ["PAY-LIVE-01", "Payroll", "Batch", "0xab7d…e8af", "Settled"],
  ["INV-NEG-01", "Invoice", "Underpaid", "0x1004…5924", "Rejected"],
];

export default function OverviewPage() {
  return (
    <main className="dashboard" id="main-content">
      <header className="page-heading"><div><p className="eyebrow">PROTOCOL CONSOLE / OVERVIEW</p><h1>Settlement operations</h1><p>Observe every obligation from source payment to finalized accounting evidence.</p></div><ButtonLink href="/invoices/new">Create invoice <span aria-hidden="true">+</span></ButtonLink></header>
      <div className="metric-grid">
        <Card><div><small>LIVE WORKFLOWS</small><Badge tone="success">Verified</Badge></div><strong>2<span>/2</span></strong><p>Invoice and payroll settled end to end.</p></Card>
        <Card><div><small>PROOF COVERAGE</small><span className="metric-spark" aria-hidden="true"><i /><i /><i /><i /></span></div><strong>100<span>%</span></strong><p>All rehearsed paths have public evidence.</p></Card>
        <Card><div><small>CUSTODIAL EXPOSURE</small><Badge>Protocol</Badge></div><strong>$0</strong><p>ProofPay never takes custody of user funds.</p></Card>
      </div>
      <div className="dashboard-grid">
        <Card className="proof-card"><div className="card-heading"><div><p className="eyebrow">LATEST SETTLEMENT</p><h2>Invoice · 20.00 USDC</h2></div><Badge tone="success">Finalized</Badge></div><ProofTimeline current={6} /><footer><span>Source <code>0x232c…f11c</code></span><span>Receipt <code>0x88cb…d59f</code></span></footer></Card>
        <Card className="network-card"><div className="card-heading"><p className="eyebrow">NETWORK HEALTH</p><span className="live-dot" aria-hidden="true" /></div><div className="network-ring"><strong>2</strong><span>chains<br />online</span></div><dl><div><dt>Ethereum Sepolia</dt><dd>Source</dd></div><div><dt>Creditcoin CC3</dt><dd>Authority</dd></div><div><dt>Attestcoin</dt><dd>Proof layer</dd></div></dl></Card>
      </div>
      <Card className="activity-card"><div className="card-heading"><div><p className="eyebrow">TESTNET EVIDENCE</p><h2>Recent protocol activity</h2></div><a href="/ledger">Open ledger <span aria-hidden="true">↗</span></a></div><Table><thead><tr><th>Reference</th><th>Workflow</th><th>Value</th><th>Source tx</th><th>Status</th></tr></thead><tbody>{activities.map(([reference, workflow, value, tx, status]) => <tr key={reference}><td><strong>{reference}</strong></td><td>{workflow}</td><td>{value}</td><td><code>{tx}</code></td><td><Badge tone={status === "Settled" ? "success" : "danger"}>{status}</Badge></td></tr>)}</tbody></Table></Card>
    </main>
  );
}
