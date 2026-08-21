import { Badge, ButtonLink, Card } from "@proofpay/ui";

const SEPOLIA_CONTRACT = "0x5c042c3d0b69ab95d7427175117c75218c6efd6b";
const CREDITCOIN_CONTRACT = "0xff70c845295dbda896207a56e143c4677588b311";
const INVOICE_TX = "0x232c0029c9fe8c9d6abece160c0ae024dc3290a9c47ff84dac4e37bbba4cf11c";
const workflows = [
  ["01", "Invoice settlement", "Bind every invoice to its exact token, receiver, amount, and source-chain payment."],
  ["02", "Atomic payroll", "Execute one batch and preserve independently verifiable evidence for every recipient."],
  ["03", "Auto-reconciliation", "Turn finalized contract events into balanced ledger entries and public receipts."],
];
const proofSteps = ["USDC transfer found", "Source block confirmed", "Attestcoin proof verified", "Creditcoin receipt finalized"];

export default function Home() {
  return (
    <main className="landing" id="main-content">
      <nav className="topbar" aria-label="Primary navigation">
        <a className="brand" href="#top" aria-label="ProofPay home"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span><span>ProofPay<small>SETTLEMENT OS</small></span></a>
        <div className="topbar__links"><a href="#product">Product</a><a href="#proof">Live proof</a><a href="#security">Security</a></div>
        <ButtonLink href="/overview">Open console <span aria-hidden="true">↗</span></ButtonLink>
      </nav>

      <section className="hero" id="top">
        <div className="hero__copy">
          <Badge tone="success">Live on public testnets</Badge>
          <h1>Stablecoin payments, with proof your finance team can trust.</h1>
          <p>ProofPay turns Ethereum payments into Creditcoin-finalized receipts, reconciled records, and an audit trail that anyone can verify.</p>
          <div className="actions"><ButtonLink href="/overview">Explore the console</ButtonLink><ButtonLink href="#proof" tone="quiet">Inspect live evidence <span aria-hidden="true">↓</span></ButtonLink></div>
          <dl className="hero__facts"><div><dt>Custody</dt><dd>Never</dd></div><div><dt>Payment rail</dt><dd>Ethereum</dd></div><div><dt>Proof finality</dt><dd>Creditcoin</dd></div></dl>
        </div>
        <Card className="proof-console">
          <header><div><span className="live-dot" aria-hidden="true" />VERIFICATION RUN</div><code>#00021</code></header>
          <div className="proof-console__amount"><small>INVOICE SETTLED</small><strong>20.00 <span>USDC</span></strong><p>Ethereum Sepolia → Creditcoin CC3</p></div>
          <ol>{proofSteps.map((step, index) => <li key={step}><span>{String(index + 1).padStart(2, "0")}</span><b>{step}</b><i aria-label="Complete">✓</i></li>)}</ol>
          <footer><span>Source transaction</span><a href={`https://sepolia.etherscan.io/tx/${INVOICE_TX}`} target="_blank" rel="noreferrer">{INVOICE_TX.slice(0, 10)}…{INVOICE_TX.slice(-6)} ↗</a></footer>
        </Card>
      </section>

      <section className="trust-bar" aria-label="Protocol facts"><span>NON-CUSTODIAL</span><span>REAL TESTNET TRANSACTIONS</span><span>REPLAY PROTECTED</span><span>DOUBLE-ENTRY LEDGER</span></section>

      <section className="workflow-section" id="product">
        <header className="section-heading"><div><p className="eyebrow">OPERATIONS / 01</p><h2>One proof layer.<br />Three complete workflows.</h2></div><p>Built for teams that need more than a transaction hash. ProofPay links payment intent, chain finality, and accounting evidence in one deterministic record.</p></header>
        <div className="workflow-grid">{workflows.map(([number, title, body]) => <Card key={title}><span>{number}</span><div className="workflow-icon" aria-hidden="true" /><h3>{title}</h3><p>{body}</p><a href="/overview">Open workflow <span aria-hidden="true">↗</span></a></Card>)}</div>
      </section>

      <section className="architecture" id="proof">
        <div><p className="eyebrow">PROTOCOL / 02</p><h2>Business meaning,<br />verified onchain.</h2><p>Attestcoin proves the source transaction. ProofPay validates its business semantics. Creditcoin stores the canonical settlement result.</p><ButtonLink href="/overview" tone="secondary">See proof lifecycle</ButtonLink></div>
        <ol className="protocol-stack">
          <li><span>01</span><div><small>PAYMENT SOURCE</small><strong>Ethereum Sepolia</strong><p>USDC transfer or atomic BatchPay execution.</p></div><Badge tone="success">Confirmed</Badge></li>
          <li><span>02</span><div><small>CONTINUITY PROOF</small><strong>Attestcoin</strong><p>Merkle inclusion and source-chain continuity.</p></div><Badge tone="success">Verified</Badge></li>
          <li><span>03</span><div><small>SETTLEMENT AUTHORITY</small><strong>Creditcoin CC3</strong><p>Immutable obligation checks and receipt event.</p></div><Badge tone="success">Finalized</Badge></li>
        </ol>
      </section>

      <section className="evidence-section">
        <header className="section-heading"><div><p className="eyebrow">LIVE EVIDENCE / 03</p><h2>Don’t trust the deck.<br />Verify the contracts.</h2></div><p>No screenshots and no simulated hashes. These deployments and settlement paths are publicly inspectable.</p></header>
        <div className="evidence-grid">
          <a className="evidence-card" href={`https://sepolia.etherscan.io/address/${SEPOLIA_CONTRACT}`} target="_blank" rel="noreferrer"><small>ETHEREUM SEPOLIA</small><strong>BatchPay</strong><code>{SEPOLIA_CONTRACT}</code><span>View contract ↗</span></a>
          <a className="evidence-card" href={`https://creditcoin-testnet.blockscout.com/address/${CREDITCOIN_CONTRACT}`} target="_blank" rel="noreferrer"><small>CREDITCOIN CC3</small><strong>ProofPaySettlement</strong><code>{CREDITCOIN_CONTRACT}</code><span>View contract ↗</span></a>
          <div className="evidence-card evidence-card--stat"><small>REHEARSED PATHS</small><strong>3 / 3</strong><p>Invoice settled<br />Payroll settled<br />Underpayment rejected</p></div>
        </div>
      </section>

      <section className="security" id="security">
        <div><p className="eyebrow">TRUST MODEL / 04</p><h2>Designed to verify money.<br />Never to hold it.</h2></div>
        <div className="security-list"><div><span>01</span><p><strong>Non-custodial by design</strong>Funds move from the payer wallet directly to intended recipients.</p></div><div><span>02</span><p><strong>Deterministic semantics</strong>Token, receiver, amount, expiry, and replay identity are checked onchain.</p></div><div><span>03</span><p><strong>Events over promises</strong>Only finalized Creditcoin events can authorize settlement and ledger posting.</p></div></div>
      </section>

      <section className="final-cta"><Badge>PUBLIC TESTNET ALPHA</Badge><h2>Make every payment<br />accountable by default.</h2><p>Run the working product, inspect the evidence, and follow each payment from intent to final receipt.</p><div className="actions"><ButtonLink href="/overview">Launch ProofPay</ButtonLink><a href="#proof" className="text-link">Review architecture <span aria-hidden="true">↗</span></a></div></section>
      <footer className="footer"><a className="brand" href="#top"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span><span>ProofPay<small>SETTLEMENT OS</small></span></a><p>Verifiable payment operations for the real world.</p><div><span>Ethereum Sepolia</span><span>Creditcoin CC3</span><small>© 2026</small></div></footer>
    </main>
  );
}
