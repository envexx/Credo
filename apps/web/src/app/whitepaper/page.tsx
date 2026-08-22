import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Technical Paper",
  description:
    "Credo technical paper: non-custodial settlement operating system for stablecoin business payments — architecture, settlement verification, security model, and live testnet evidence.",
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

export default function WhitepaperPage() {
  return (
    <main className="whitepaper" id="main-content">
      <header>
        <span className="badge">Technical Paper</span>
        <h1>Credo</h1>
        <p className="meta">
          <span>Version 0.2.0-beta.1</span>
          <span>August 2026</span>
          <span>Ethereum Sepolia → Creditcoin CC3</span>
          <span>Attestcoin Protocol on Creditcoin</span>
        </p>
      </header>

      <h2>Abstract</h2>
      <p>
        Credo is a <strong>non-custodial settlement operating system</strong> for stablecoin business
        payments. It turns a source-chain stablecoin transaction into{" "}
        <strong>cryptographically verifiable business evidence</strong>: an invoice or payroll obligation
        is registered on Creditcoin, the payment is proven through Attestcoin, and settlement is finalized
        on-chain — after which reconciliation, a balanced double-entry ledger, and public receipts are
        derived from the finalized event.
      </p>
      <blockquote>
        <p>The core claim: a business obligation is settled <strong>only</strong> when a Creditcoin
        contract event says so. The database does not decide whether something was paid; the
        settlement contract does.</p>
      </blockquote>

      <h2>1. Problem</h2>
      <p>Stablecoins solved the <em>movement</em> of money. They did not solve the <em>operation</em> of payments.</p>
      <ul>
        <li>A transaction hash that does not explain <strong>which invoice or payroll obligation</strong> was paid.</li>
        <li>Manual reconciliation across wallets, amounts, recipients, spreadsheets, and accounting systems.</li>
        <li>Audit evidence built from screenshots and internal database flags.</li>
        <li>Cross-chain verification that relies on RPC providers, indexers, or trusted backend observers.</li>
      </ul>

      <h2>2. Solution</h2>
      <p>Credo creates a verifiable chain:</p>
      <pre>{`Business Obligation → Payment Intent → Stablecoin Transaction → Cross-Chain Proof
        → On-Chain Settlement → Accounting Evidence`}</pre>
      <p>
        Every obligation is bound to its <strong>token, receiver, expected amount, expiry, commitment,
        source chain, and source transaction</strong>. Attestcoin proves the source payment; the{" "}
        <code>ProofPaySettlement</code> contract on Creditcoin verifies and finalizes it; PostgreSQL
        stores the operational read model and the balanced ledger.
      </p>

      <h2>3. Architecture</h2>
      <ol>
        <li>Payer wallet signs a USDC transfer on Ethereum Sepolia (directly or through <code>BatchPay</code>).</li>
        <li>Credo requests an <strong>Attestcoin proof</strong> — a Merkle inclusion proof plus continuity proof.</li>
        <li>The proof is submitted to <code>ProofPaySettlement</code> on Creditcoin.</li>
        <li>The contract invokes the <strong>native USC v2 verifier precompile <code>0x0FD2</code></strong> — verification executes inside the Creditcoin execution environment, not in a backend.</li>
        <li>On success a settlement event is emitted; on failure the transaction is rejected.</li>
      </ol>
      <p>
        Components: Next.js web/API, Manifest V3 companion, TypeScript worker with PostgreSQL job
        leases, four focused packages, and two non-upgradeable Solidity contracts.
      </p>

      <h2>4. Settlement Verification</h2>
      <p>The contract validates:</p>
      <pre>{`✓ Source chain            ✓ Expected receiver
✓ Transaction success     ✓ Required amount
✓ Expected token          ✓ Expiration
✓ Commitment              ✓ Source transaction identity
✓ Replay protection  keccak256(chainKey, blockHeight, transactionIndex)`}</pre>
      <p>
        Rejected cases: wrong token, wrong recipient, underpayment, expired payment, failed receipt,
        and proof replay. Settlement authority is the <strong>on-chain event</strong> — never an API
        response, webhook, or database flag.
      </p>

      <h2>5. Product Workflows</h2>
      <table>
        <thead><tr><th>Workflow</th><th>Flow</th></tr></thead>
        <tbody>
          <tr><td><strong>Invoice settlement</strong></td><td>Create → publish immutable obligation → client pays USDC from any wallet → proof → on-chain settlement → <code>SETTLED</code></td></tr>
          <tr><td><strong>Atomic payroll</strong></td><td>Create pay run → owner approves → one <code>BatchPay</code> transaction → proof → contract verifies every committed transfer → all-or-nothing settlement</td></tr>
          <tr><td><strong>Reconciliation</strong></td><td>Deterministic matching against finalized events; mismatches become explicit exceptions (<code>UNDERPAID</code>, <code>OVERPAID</code>, <code>WRONG_TOKEN</code>, …)</td></tr>
          <tr><td><strong>Accounting evidence</strong></td><td>Finalized events post balanced double-entry journals (<code>Σ Debit = Σ Credit</code>) and public, account-free settlement receipts</td></tr>
        </tbody>
      </table>

      <h2>6. Security Model</h2>
      <ul>
        <li><strong>Non-custodial</strong> — Credo never stores customer private keys, seed phrases, or balances; the only contract able to move user-selected funds is the explicitly invoked <code>BatchPay</code>.</li>
        <li><strong>On-chain validation</strong> of every obligation and proof.</li>
        <li><strong>Idempotent financial operations</strong> — idempotency keys, replay-safe event processing, journals committed atomically with settlement.</li>
        <li><strong>Wallet authentication</strong> — origin-bound, purpose-bound, expiring signed challenges; server-side session revocation; capability-based authorization (owner / operator / viewer).</li>
        <li><strong>Secret hygiene</strong> — <code>.env</code> gitignored; health endpoints never expose secrets; the extension requests only <code>activeTab</code>, <code>contextMenus</code>, <code>sidePanel</code>, and <code>storage</code>.</li>
      </ul>

      <h2>7. Accounting Model</h2>
      <p>Ledger entries are <strong>downstream from settlement</strong>:</p>
      <pre>{`Blockchain Payment → Verified Settlement → Settlement Event → Accounting Journal`}</pre>
      <p>
        Never: <em>payment → database assumes success → accounting entry</em>. This gives a clear
        provenance chain: business obligation → payment → proof → settlement → accounting record.
      </p>

      <h2>8. Testnet Evidence</h2>
      <p>Public, independently inspectable (verified August 21, 2026).</p>
      <table>
        <thead><tr><th>Path</th><th>Sepolia source</th><th>Creditcoin settlement</th><th>Result</th></tr></thead>
        <tbody>
          {evidence.map(([path, src, cc, result]) => (
            <tr key={path}>
              <td>{path}</td>
              <td><Tx hash={src} /></td>
              <td><Tx hash={cc} /></td>
              <td><strong>{result}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Each Creditcoin receipt contains an event produced by the native verifier <code>0x0FD2</code>.
        Deployment and rehearsal scripts reject missing or malformed evidence — no synthetic proof data.
      </p>

      <h2>9. Roadmap</h2>
      <table>
        <thead><tr><th>Phase</th><th>Status</th><th>Scope</th></tr></thead>
        <tbody>
          <tr><td>0 — Settlement primitive</td><td>✅</td><td>Cross-chain proof, settlement contract, invoice / payroll / negative-path</td></tr>
          <tr><td>1 — Business operations</td><td>✅</td><td>Reconciliation engine, double-entry ledger, public receipts, browser companion</td></tr>
          <tr><td>2 — Production readiness</td><td>○</td><td>Additional stablecoins / networks, production proof infra, monitoring, security review</td></tr>
          <tr><td>3 — Finance integrations</td><td>○</td><td>Accounting / ERP integrations, treasury workflows, approval policies, export APIs</td></tr>
          <tr><td>4 — Settlement network</td><td>○</td><td>Multi-chain obligations, programmable policies, cross-border AP, autonomous operations</td></tr>
        </tbody>
      </table>

      <h2>10. Disclaimer</h2>
      <p>
        Credo is a <strong>public testnet Beta</strong> (release <code>0.2.0-beta.1</code>). It is not
        a production financial service; mainnet use remains gated by security, operations, and legal
        readiness. This paper is technical documentation, not financial advice.
      </p>
    </main>
  );
}
