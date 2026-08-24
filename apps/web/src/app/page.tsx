import type { Metadata } from "next";
import { Badge, ButtonLink, Card } from "@credo/ui";
import deployment from "../../../../deployments/testnet.json";
import evidence from "../../../../evidence/live-testnet.json";

export const metadata: Metadata = {
  title: "The Verifiable Settlement Layer for Business Receivables",
  description:
    "Register a business receivable, pay on Ethereum, prove through Attestcoin, and reuse the finalized Creditcoin settlement as accounting and financing evidence.",
};

const SITE_URL = process.env.APP_BASE_URL ?? "https://credo.coresolution.digital";
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", name: "Credo", url: SITE_URL, logo: `${SITE_URL}/logo.png` },
    {
      "@type": "SoftwareApplication",
      name: "Credo",
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web",
      url: SITE_URL,
      description: "The verifiable settlement and eligibility layer for business receivables, powered by Attestcoin and Creditcoin.",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
  ],
};

const SEPOLIA_CONTRACT = deployment.source.address;
const CREDITCOIN_CONTRACT = deployment.creditcoin.address;
const INVOICE_TX = evidence.invoice.sourceTxHash;
const workflows = [
  ["01", "Invoice settlement", "Bind every invoice to its exact token, receiver, amount, and source-chain payment."],
  ["02", "Atomic payroll", "Execute one batch and preserve independently verifiable evidence for every recipient."],
  ["03", "Auto-reconciliation", "Turn finalized contract events into balanced ledger entries and public receipts."],
];
export default function Home() {
  return (
    <main className="landing" id="main-content">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="topbar" aria-label="Primary navigation">
        <a className="brand" href="#top" aria-label="Credo home"><img className="brand-mark brand-mark-img" src="/logo.png" alt="Credo logo" width="36" height="36" /><span>Credo<small>VERIFIABLE SETTLEMENT</small></span></a>
        <div className="topbar__links"><a href="#top">About</a><a href="#product">Product</a><a href="#proof">Proof</a><a href="#security">Security</a><a href="/whitepaper">Whitepaper</a></div>
        <span className="topbar__network"><i aria-hidden="true" /> Sepolia + CC3</span>
        <ButtonLink href="/overview">Open console <span aria-hidden="true">↗</span></ButtonLink>
      </nav>

      <section className="hero hero--orbital" id="top">
        <div className="orbit orbit--left" aria-hidden="true" /><div className="orbit orbit--center" aria-hidden="true" /><div className="orbit orbit--right" aria-hidden="true" />
        <dl className="orbital-stats orbital-stats--left"><div><dt>2</dt><dd>Live contracts</dd></div><div><dt>$0</dt><dd>Funds held</dd></div></dl>
        <div className="hero__copy">
          <Badge tone="success">Powered by Creditcoin USC</Badge>
          <h1>The <em>verifiable settlement layer</em> for business receivables.</h1>
          <p>Register the obligation. Pay on Ethereum. Prove through Attestcoin. Settle and reuse the evidence on Creditcoin.</p>
          <a className="orbital-cta" href="#product" aria-label="Explore Credo"><span aria-hidden="true">↘</span></a>
        </div>
        <dl className="orbital-stats orbital-stats--right"><div><dt>3/3</dt><dd>Rehearsed paths</dd></div><div><dt>2</dt><dd>Public networks</dd></div></dl>
        <div className="proof-ribbon"><div className="proof-ribbon__steps" aria-label="Settlement stages"><span className="is-active">1</span><span>2</span><span>3</span></div><p><strong>20 USDC settled.</strong> Ethereum payment verified through Attestcoin and finalized on Creditcoin.</p><a href={`https://sepolia.etherscan.io/tx/${INVOICE_TX}`} target="_blank" rel="noreferrer" aria-label="View settled transaction">↗</a></div>
      </section>

      <section className="trust-bar" aria-label="Protocol facts"><span>NON-CUSTODIAL</span><span>REAL TESTNET TRANSACTIONS</span><span>REPLAY PROTECTED</span><span>DOUBLE-ENTRY LEDGER</span><span>PUBLIC EVIDENCE API</span></section>

      <section className="workflow-section" id="product">
        <header className="section-heading"><div><p className="eyebrow">RWA RECEIVABLE / 01</p><h2>One receivable.<br />Reusable settlement evidence.</h2></div><p>Credo registers an invoice receivable as an immutable business obligation, verifies its payment through Attestcoin, and turns the finalized Creditcoin event into accounting and financing evidence. Payroll and reconciliation are reference workflows on the same primitive.</p></header>
        <div className="workflow-grid">{workflows.map(([number, title, body]) => <Card key={title}><span>{number}</span><div className="workflow-icon" aria-hidden="true" /><h3>{title}</h3><p>{body}</p><a href="/overview">Open workflow <span aria-hidden="true">↗</span></a></Card>)}</div>
      </section>

      <section className="architecture" id="proof">
        <div><p className="eyebrow">PROTOCOL / 02</p><h2>Business meaning,<br />verified onchain.</h2><p>Attestcoin proves the source transaction. Credo validates its business semantics. Creditcoin stores the canonical settlement result.</p><ButtonLink href="/overview" tone="secondary">See proof lifecycle</ButtonLink></div>
        <ol className="protocol-stack">
          <li><span>01</span><div><small>PAYMENT SOURCE</small><strong>Ethereum Sepolia</strong><p>USDC transfer or atomic BatchPay execution.</p></div><Badge tone="success">Confirmed</Badge></li>
          <li><span>02</span><div><small>CONTINUITY PROOF</small><strong>Attestcoin</strong><p>Merkle inclusion and source-chain continuity.</p></div><Badge tone="success">Verified</Badge></li>
          <li><span>03</span><div><small>SETTLEMENT AUTHORITY</small><strong>Creditcoin CC3</strong><p>Immutable obligation checks and receipt event.</p></div><Badge tone="success">Finalized</Badge></li>
        </ol>
      </section>

      <section className="evidence-section" id="evidence">
        <header className="section-heading"><div><p className="eyebrow">LIVE EVIDENCE / 03</p><h2>Don’t trust the deck.<br />Verify the contracts.</h2></div><p>No screenshots and no simulated hashes. These deployments and settlement paths are publicly inspectable — by people in the browser and by programs via the machine-readable <a href="/api/public/evidence" style={{ color: "var(--signal)", textDecoration: "underline" }}>evidence API</a>.</p></header>
        <div className="evidence-grid">
          <article className="evidence-card"><div className="chain-mark" aria-hidden="true">E</div><div className="evidence-card__body"><small>ETHEREUM SEPOLIA</small><strong>BatchPay</strong><code>{SEPOLIA_CONTRACT.slice(0, 8)}…{SEPOLIA_CONTRACT.slice(-6)}</code></div><a className="evidence-arrow" href={`https://sepolia.etherscan.io/address/${SEPOLIA_CONTRACT}`} target="_blank" rel="noreferrer" aria-label="View BatchPay on Etherscan">↗</a></article>
          <article className="evidence-card"><div className="chain-mark chain-mark--credit" aria-hidden="true">C</div><div className="evidence-card__body"><small>CREDITCOIN CC3</small><strong>ProofPaySettlement</strong><code>{CREDITCOIN_CONTRACT.slice(0, 8)}…{CREDITCOIN_CONTRACT.slice(-6)}</code></div><a className="evidence-arrow" href={`https://creditcoin-testnet.blockscout.com/address/${CREDITCOIN_CONTRACT}`} target="_blank" rel="noreferrer" aria-label="View ProofPaySettlement on Blockscout">↗</a></article>
          <article className="evidence-card evidence-card--stat"><div><small>REHEARSED PATHS</small><strong>3 <span>/ 3</span></strong></div><ul><li><i aria-hidden="true">✓</i>Invoice settled</li><li><i aria-hidden="true">✓</i>Payroll settled</li><li><i aria-hidden="true">✓</i>Underpayment rejected</li></ul></article>
        </div>
      </section>

      <section className="security" id="security">
        <div><p className="eyebrow">TRUST MODEL / 04</p><h2>Designed to verify money.<br />Never to hold it.</h2></div>
        <div className="security-list"><div><span>01</span><p><strong>Non-custodial by design</strong>Funds move from the payer wallet directly to intended recipients.</p></div><div><span>02</span><p><strong>Deterministic semantics</strong>Token, receiver, amount, expiry, and replay identity are checked onchain.</p></div><div><span>03</span><p><strong>Events over promises</strong>Only finalized Creditcoin events can authorize settlement and ledger posting.</p></div></div>
      </section>

      <section className="final-cta"><Badge>PUBLIC TESTNET BETA</Badge><h2>Turn receivable settlement<br />into reusable evidence.</h2><p>Run the working product, inspect the settlement, and follow one obligation from payment to balanced accounting evidence.</p><p className="mainnet-note">Built on Creditcoin's live USC verification rail. This public beta remains on public testnets while audit, managed-key, recovery, legal, and design-partner gates complete.</p><div className="actions"><ButtonLink href="/overview">Launch Credo</ButtonLink><a href="https://chromewebstore.google.com/detail/bajfldoehhjbnhpjhnocegeffihfeglc" target="_blank" rel="noreferrer" className="text-link chrome-cta"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: "6px" }}><path d="M12 0C8.21 0 4.831 1.757 2.632 4.501l3.953 6.848A5.454 5.454 0 0 1 12 6.545h10.691A12 12 0 0 0 12 0zM1.931 5.47A11.943 11.943 0 0 0 0 12c0 6.012 4.42 10.991 10.175 11.864l3.953-6.847a5.45 5.45 0 0 1-6.865-2.29L1.931 5.47zm13.442 1.125a5.446 5.446 0 0 1 2.152 6.405h.001l-4.344 7.523c.27.043.548.065.83.065 3.199 0 5.792-2.593 5.792-5.792 0-3.085-2.41-5.609-5.431-5.777v-.006z"/></svg>Add to Chrome <span aria-hidden="true">↗</span></a></div></section>
      <footer className="footer"><a className="brand" href="#top"><img className="brand-mark brand-mark-img" src="/logo.png" alt="Credo logo" width="36" height="36" /><span>Credo<small>VERIFIABLE SETTLEMENT</small></span></a><p>Proof-backed settlement for business receivables.</p><div><span>Ethereum Sepolia</span><span>Creditcoin CC3</span><small>© 2026</small></div></footer>
    </main>
  );
}
