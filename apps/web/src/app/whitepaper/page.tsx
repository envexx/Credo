import type { Metadata } from "next";
import { ButtonLink } from "@credo/ui";

export const metadata: Metadata = {
  title: "Why Credo — Whitepaper",
  description:
    "Why businesses choose Credo: verifiable stablecoin settlement, non-custodial by design, atomic payroll, automatic reconciliation, and accounting-ready evidence — with live testnet proof.",
};

const ETHERSCAN = "https://sepolia.etherscan.io/tx/";
const BLOCKSCOUT = "https://creditcoin-testnet.blockscout.com/tx/";

const evidence: Array<[string, string, string, string]> = [
  ["Invoice · 5.0 USDC", "0x232c00…cf11c", "0x88cb6e…4cd59f", "SETTLED"],
  ["Atomic payroll · 1.0 + 2.0 USDC", "0xab7d15…e8af", "0xadeaef…fb67", "SETTLED"],
  ["Underpayment · 1.0 vs 2.0 USDC", "0x1004a0…f5924", "0x6aa3ae…6650", "REJECTED"],
];

const evidenceTxs: Record<string, [string, string]> = {
  "0x232c00…cf11c": ["232c0029c9fe8c9d6abece160c0ae024dc3290a9c47ff84dac4e37bbba4cf11c", ETHERSCAN],
  "0x88cb6e…4cd59f": ["88cb6e21169f1b80f043f66fbeff36c13ccdd2f95aaf34243295e7a08b4cd59f", BLOCKSCOUT],
  "0xab7d15…e8af": ["ab7d15355d60880211b572ff6cf1da49659eb9f04849072dded18edcf986e8af", ETHERSCAN],
  "0xadeaef…fb67": ["adeaefe997d3c215e9bfcf661455906cb1ae120ef6988837ed0ede235fe7fb67", BLOCKSCOUT],
  "0x1004a0…f5924": ["1004a0932639f777c90deb1a437dd8036277f0e9915c4a03deaac535806f5924", ETHERSCAN],
  "0x6aa3ae…6650": ["6aa3ae0746fba7265668857bea0aa61be7677e3d9095a6c92115a6e392396650", BLOCKSCOUT],
};

function Tx({ hash }: { hash: string }) {
  const entry = evidenceTxs[hash];
  if (!entry) return <code>{hash}</code>;
  const [full, base] = entry;
  return <a href={`${base}${full}`} target="_blank" rel="noreferrer"><code>{hash}</code></a>;
}

const workflows: Array<[string, string]> = [
  ["Invoice settlement", "Publish an immutable obligation → your customer pays USDC from their own wallet → Credo verifies and settles it."],
  ["Atomic payroll", "One BatchPay transaction pays every contractor — all succeed together or none do."],
  ["Auto-reconciliation", "Transactions are matched to obligations deterministically; mismatches become explicit exceptions, never silent."],
  ["Accounting evidence", "Balanced double-entry journals and public receipts are generated only from finalized on-chain settlement."],
  ["Public receipts", "Account-free, independently verifiable settlement records for auditors and counterparties."],
  ["Browser companion", "A Manifest V3 extension captures explorer transactions directly into your workflow."],
];

const differentiators: Array<[string, string, string]> = [
  ["Send stablecoins", "✅", "✅"],
  ["Invoice tracking", "✅", "✅"],
  ["Payroll", "✅", "✅"],
  ["Reconciliation", "⚠️ Often manual", "✅ Deterministic"],
  ["Accounting ledger", "✅", "✅"],
  ["Source-chain proof", "❌ / trusted provider", "✅"],
  ["Cross-chain verification", "❌", "✅ Attestcoin"],
  ["Settlement enforced on-chain", "❌", "✅"],
  ["Database-independent evidence", "❌", "✅"],
  ["Public settlement receipts", "Rare", "✅"],
  ["Non-custodial", "Varies", "✅"],
];

const tiers: Array<[string, string, string]> = [
  ["Free", "Small teams evaluating Credo", "Limited invoices and public receipts"],
  ["Team", "Active distributed teams", "Payroll, reconciliation, approvals, and exports"],
  ["Growth", "Platforms and treasury operators", "API, webhooks, policy controls, multiple organizations"],
  ["Enterprise", "Regulated or high-volume operators", "SLA, custom controls, deployment and compliance support"],
];

export default function WhitepaperPage() {
  return (
    <main className="whitepaper" id="main-content">
      <header>
        <span className="badge">Whitepaper · v0.2.0-beta.1</span>
        <h1>Why businesses choose Credo</h1>
        <p>
          Stablecoins move money. <strong>Credo proves what the money settled.</strong> Invoice,
          payroll, reconciliation, and accounting evidence — connected by verifiable cross-chain
          settlement, without ever holding your funds.
        </p>
        <div className="meta">
          <span>Non-custodial</span><span>Cross-chain</span><span>Verifiable</span><span>Accounting-ready</span>
        </div>
        <div className="actions" style={{ marginTop: "1.5rem" }}>
          <ButtonLink href="/overview">Open console <span aria-hidden="true">↗</span></ButtonLink>
          <a className="button button--secondary" href="#evidence">See live evidence</a>
        </div>
      </header>

      <h2 id="problem"><span className="eyebrow">The problem</span></h2>
      <p>
        Sending USDC globally takes seconds. <strong>Running payments is still manual.</strong> A
        transaction hash doesn&apos;t tell you which invoice it paid. Finance teams match wallets,
        amounts, and recipients in spreadsheets. Audit evidence is screenshots and database flags.
      </p>
      <blockquote>
        <p>The database does not decide whether something was paid. <strong>The settlement contract does.</strong></p>
      </blockquote>

      <h2><span className="eyebrow">What Credo does</span></h2>
      <div className="workflow-grid">
        {workflows.map(([title, body]) => (
          <article className="card" key={title}>
            <h3 className="card-heading">{title}</h3>
            <p>{body}</p>
          </article>
        ))}
      </div>

      <h2><span className="eyebrow">What makes Credo different</span></h2>
      <table>
        <thead><tr><th>Capability</th><th>Typical system</th><th>Credo</th></tr></thead>
        <tbody>
          {differentiators.map(([cap, typical, credo]) => (
            <tr key={cap}><td>{cap}</td><td>{typical}</td><td><strong>{credo}</strong></td></tr>
          ))}
        </tbody>
      </table>
      <p>
        Credo is not another wallet. It is the <strong>business operating layer around stablecoin
        settlement</strong> — the layer that turns a payment into evidence your auditor,
        counterparty, and accounting system can verify independently.
      </p>

      <h2><span className="eyebrow">Business model</span></h2>
      <p>
        Software subscription priced by operational complexity — <strong>no custody, no percentage
        taken from customer funds</strong>. The first customers are crypto-native agencies, DAO
        contributor operations, and treasury teams that already pay 20–200 stablecoin payments a
        month and reconcile manually.
      </p>
      <table>
        <thead><tr><th>Plan</th><th>Intended customer</th><th>Value</th></tr></thead>
        <tbody>
          {tiers.map(([plan, customer, value]) => (
            <tr key={plan}><td><strong>{plan}</strong></td><td>{customer}</td><td>{value}</td></tr>
          ))}
        </tbody>
      </table>
      <p>
        Success metric: <strong>the percentage of payment obligations reconciled without manual
        intervention</strong>. Go-to-market: three to five design partners run a real workflow on
        testnet, measure manual work removed, then convert to a paid Team plan.
      </p>

      <h2><span className="eyebrow">How it works</span></h2>
      <ol>
        <li>Create an invoice or payroll obligation — still a draft, no transaction.</li>
        <li>Publish it on Creditcoin: token, receiver, amount, and expiry become an <strong>immutable obligation</strong>.</li>
        <li>Your customer (or your treasury) pays USDC from their own wallet — Credo never touches funds.</li>
        <li>Attestcoin proves the source transaction; <code>ProofPaySettlement</code> validates it natively on Creditcoin.</li>
        <li>On success, settlement finalizes: reconciliation updates, a balanced journal posts, and a public receipt is issued.</li>
      </ol>

      <h2 id="evidence"><span className="eyebrow">Live testnet evidence</span></h2>
      <p>
        Not an architecture proposal — the complete flow has been executed end-to-end on public
        testnets and is independently inspectable (verified August 21, 2026).
      </p>
      <table>
        <thead><tr><th>Path</th><th>Sepolia source</th><th>Creditcoin settlement</th><th>Result</th></tr></thead>
        <tbody>
          {evidence.map(([path, src, cc, result]) => (
            <tr key={path}><td>{path}</td><td><Tx hash={src} /></td><td><Tx hash={cc} /></td><td><strong>{result}</strong></td></tr>
          ))}
        </tbody>
      </table>
      <p>
        Each settlement receipt contains an event from the <strong>native USC v2 verifier
        precompile <code>0x0FD2</code></strong> — verification happens inside the Creditcoin
        execution environment, not in a backend. The underpayment test matters: Credo proves whether
        a transaction satisfies the <em>business obligation</em>, not merely that it exists.
      </p>

      <h2><span className="eyebrow">Security, without the fine print</span></h2>
      <ul>
        <li><strong>Non-custodial</strong> — no private keys, seed phrases, or balances stored. The only contract that can move funds is the explicitly invoked <code>BatchPay</code>.</li>
        <li><strong>On-chain validation</strong> — token, receiver, amount, expiry, commitment, source chain, and replay protection are checked by the contract.</li>
        <li><strong>Idempotent financial operations</strong> — every mutation carries an idempotency key; journals balance inside one transaction.</li>
        <li><strong>Wallet authentication</strong> — origin-bound signed challenges, server-side revocation, capability-based roles (owner / operator / viewer).</li>
      </ul>

      <h2><span className="eyebrow">Roadmap</span></h2>
      <table>
        <thead><tr><th>Phase</th><th>Status</th><th>Scope</th></tr></thead>
        <tbody>
          <tr><td>0 — Settlement primitive</td><td>✅</td><td>Cross-chain proof, settlement contract, invoice / payroll / negative-path</td></tr>
          <tr><td>1 — Business operations</td><td>✅</td><td>Reconciliation engine, double-entry ledger, public receipts, browser companion</td></tr>
          <tr><td>2 — Production readiness</td><td>○</td><td>Additional stablecoins / networks, production proof infrastructure, monitoring, security review</td></tr>
          <tr><td>3 — Finance integrations</td><td>○</td><td>Accounting / ERP integrations, treasury workflows, approval policies, export APIs</td></tr>
          <tr><td>4 — Settlement network</td><td>○</td><td>Multi-chain obligations, programmable policies, cross-border AP, autonomous operations</td></tr>
        </tbody>
      </table>

      <div className="final-cta" style={{ marginTop: "4rem", padding: 0, border: 0 }}>
        <h2 style={{ fontSize: "clamp(2rem,4vw,3.2rem)" }}>Try the working product.</h2>
        <p>Run the real workflow on public testnets, inspect the evidence, and follow every payment from intent to final receipt.</p>
        <div className="actions">
          <ButtonLink href="/overview">Open console <span aria-hidden="true">↗</span></ButtonLink>
          <a className="text-link" href="https://github.com/envexx/Credo" target="_blank" rel="noreferrer">Source code <span aria-hidden="true">↗</span></a>
        </div>
        <p className="meta" style={{ marginTop: "2rem" }}>
          Public testnet beta — not a production financial service. Mainnet use remains gated by security, operations, and legal readiness.
        </p>
      </div>
    </main>
  );
}
