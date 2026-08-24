import { Badge } from "@credo/ui";
import { CopyChip } from "../../../components/copy-chip";
import { notFound } from "next/navigation";
import { db } from "../../../lib/db";
import { findPublicEvidence } from "../../../lib/receipts/evidence";

const CHAIN_NAMES: Record<string, string> = { "1": "Ethereum Sepolia" };
const TOKEN_NAMES: Record<string, string> = {
  "0x1c7d4b196cb0c7b01d743fbc6116a902379c7238": "USDC · Ethereum Sepolia",
};

function formatAmount(amountAtomic: bigint | string, token: string) {
  const raw = typeof amountAtomic === "bigint" ? amountAtomic.toString() : String(amountAtomic).trim();
  const padded = raw.padStart(7, "0");
  const whole = Number(padded.slice(0, padded.length - 6)).toLocaleString("en-US");
  const fraction = padded.slice(padded.length - 6).replace(/0+$/, "").padEnd(2, "0");
  const symbol = (TOKEN_NAMES[token.toLowerCase()] ?? "USDC").split(" ")[0];
  return `${whole}.${fraction} ${symbol}`;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
}

export default async function ReceiptPage({ params }: { params: Promise<{ publicToken: string }> }) {
  const { publicToken } = await params;
  const receipt = await findPublicEvidence(db, publicToken);
  if (!receipt) notFound();
  return <main className="receipt-page">
    <p className="eyebrow">PUBLIC PROOF</p>
    <h1>Payment settled</h1>
    <p className="muted">This settlement was verified cryptographically and finalized on Creditcoin. Anyone with this link can independently verify it on-chain.</p>
    <dl className="receipt-facts">
      <div><dt>Status</dt><dd><Badge tone="success">{receipt.status}</Badge></dd></div>
      <div><dt>Type</dt><dd>{receipt.obligationKind}</dd></div>
      <div><dt>Amount</dt><dd><strong>{formatAmount(receipt.amountAtomic, receipt.token)}</strong></dd></div>
      <div><dt>Token</dt><dd>{TOKEN_NAMES[receipt.token.toLowerCase()] ?? receipt.token}</dd></div>
      <div><dt>Source chain</dt><dd>{CHAIN_NAMES[String(receipt.sourceChainKey)] ?? String(receipt.sourceChainKey)}</dd></div>
      <div><dt>Source transaction</dt><dd><CopyChip hint="Sepolia transaction" href={`https://sepolia.etherscan.io/tx/${receipt.sourceTxHash}`} value={receipt.sourceTxHash} /></dd></div>
      <div><dt>Creditcoin transaction</dt><dd><CopyChip hint="Creditcoin CC3 transaction" href={`https://explorer.cc3-testnet.creditcoin.network/tx/${receipt.creditcoinTxHash}`} value={receipt.creditcoinTxHash} /></dd></div>
      <div><dt>Finalized</dt><dd>{formatTime(receipt.finalizedAt.toISOString())} UTC</dd></div>
    </dl>
    <section className="eligibility-panel" aria-labelledby="eligibility-heading">
      <p className="eyebrow">INDEPENDENT CAPITAL CHECK</p>
      <h2 id="eligibility-heading">{receipt.eligibility.decision}</h2>
      <p className="muted">Deterministic settlement eligibility derived from this public evidence. This is not underwriting, credit approval, or a transfer of legal ownership.</p>
      <ul className="eligibility-checks">
        <li>✓ Finalized invoice settlement</li><li>✓ Attestcoin USC v2 provenance</li><li>✓ Valid source and Creditcoin transactions</li><li>✓ Positive settled amount</li><li>✓ Posted balanced journal</li>
      </ul>
      {receipt.eligibility.reasonCodes.length > 0 && <p role="status">Review required: {receipt.eligibility.reasonCodes.join(", ")}</p>}
      <a className="button button--secondary" href={`/api/public/evidence/${publicToken}`}>Open machine-readable evidence</a>
    </section>
    <footer className="receipt-footer">
      <CopyChip hint="Verification link" value={`https://credo.coresolution.digital/receipts/${publicToken}`} />
    </footer>
  </main>;
}
