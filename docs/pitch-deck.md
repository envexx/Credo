# ProofPay Pitch Deck

This is the approved narrative for a 10–12 slide investor or hackathon deck. Claims marked **Hypothesis** must not be presented as traction or verified market data.

## Slide 1 — Cover

**ProofPay**  
The settlement operating system for stablecoin business payments.

Invoice, payroll, reconciliation, and accounting evidence connected by verifiable cross-chain settlement.

## Slide 2 — The problem

Stablecoin payments move quickly, but business operations around them remain fragmented.

- A transaction hash does not explain which invoice or payroll obligation was paid.
- Finance teams manually match wallets, amounts, recipients, and accounting records.
- Screenshots and database flags are weak evidence for auditors and counterparties.
- Cross-chain verification introduces additional RPC, indexing, and trust assumptions.

## Slide 3 — The insight

Businesses do not only need payment execution. They need verifiable payment meaning.

ProofPay binds a business obligation to its token, receiver, amount, expiry, and source transaction. Finalized onchain evidence—not an API response—authorizes reconciliation and ledger posting.

## Slide 4 — The product

One non-custodial workflow:

1. Create an invoice or payroll obligation.
2. Approve it with wallet authentication.
3. Pay USDC directly from the payer wallet.
4. Verify the Ethereum transaction through Attestcoin.
5. Finalize the settlement on Creditcoin.
6. Generate reconciliation, balanced ledger entries, reports, and a public receipt.

ProofPay never holds customer funds or private keys.

## Slide 5 — What works now

- Invoice settlement end to end.
- Atomic multi-recipient payroll end to end.
- Automatic reconciliation, double-entry ledger, reports, and public receipts.
- Wallet authentication and wallet-signed USDC payment.
- Manifest V3 browser companion for transaction capture.
- Three real testnet paths: invoice settled, payroll settled, underpayment rejected.

Demo rule: open the public explorers and canonical evidence file. Do not substitute screenshots for verifiable transactions.

## Slide 6 — Why the architecture matters

| Layer | Responsibility |
|---|---|
| Ethereum Sepolia | Source USDC transfer and atomic batch payment |
| Attestcoin | Source-chain inclusion and continuity proof |
| Creditcoin CC3 | Canonical obligation validation and settlement event |
| ProofPay | Business workflow, reconciliation, accounting, and receipts |

Security properties include wrong-token, wrong-recipient, underpayment, expiry, failed-receipt, and replay rejection.

## Slide 7 — Initial customer

The first target is a crypto-native organization that already pays global contributors in stablecoins and currently reconciles those payments manually.

Priority design partners:

- Web3 agencies and distributed startups.
- DAO contributor operations.
- Treasury and accounting operators.
- Contractor platforms with stablecoin payouts.

The first wedge is invoice and payroll evidence, not a general-purpose accounting suite.

## Slide 8 — Business model

**Hypothesis:** subscription software priced by operational complexity, with no custody and no percentage taken from customer funds.

| Plan | Intended customer | Proposed value |
|---|---|---|
| Free | Small teams evaluating ProofPay | Limited invoices and public receipts |
| Team | Active distributed teams | Payroll, reconciliation, approvals, and exports |
| Growth | Platforms and treasury operators | API, webhooks, policy controls, and multiple organizations |
| Enterprise | Regulated or high-volume operators | SLA, custom controls, deployment and compliance support |

Exact prices remain unset until willingness-to-pay interviews and three pilots are complete.

## Slide 9 — Defensibility

- End-to-end payment semantics rather than transaction monitoring alone.
- Verifiable source-chain proof connected to canonical settlement authority.
- Operational data model linking obligations, approvals, payments, settlement, and accounting.
- Public evidence and non-custodial architecture reduce trust requirements.
- Workflow integrations and historical reconciliation data create practical switching costs.

Do not claim a moat from smart contracts alone; the durable advantage must come from reliable operations, integrations, and customer workflow adoption.

## Slide 10 — Go-to-market

1. Recruit three to five design partners from crypto-native finance teams.
2. Run their real workflow on testnet and measure manual work removed.
3. Convert successful pilots to a paid Team plan.
4. Add accounting exports and APIs requested by repeated customer evidence.
5. Begin guarded mainnet operation only after security and legal gates pass.

Primary success metric: percentage of payment obligations reconciled without manual intervention.

## Slide 11 — Roadmap and milestones

- Now: public testnet Beta with real settlement evidence.
- Next: reliable hosted staging, security hardening, and design-partner pilots.
- Then: audited Production Candidate with operational controls.
- Later: low-limit guarded mainnet and paid customer conversion.

Every phase has objective exit criteria in `docs/roadmap.md`.

## Slide 12 — Ask

Current ask:

- Three to five design partners with recurring stablecoin invoice or payroll workflows.
- Security and smart-contract audit partners.
- Creditcoin and Attestcoin ecosystem support for production reliability.
- Introductions to crypto-native finance and treasury operators.

Funding amount and valuation are intentionally omitted until pilot scope, operating jurisdiction, audit cost, and twelve-month budget are defined.

## Proof appendix

- `BatchPay`: https://sepolia.etherscan.io/address/0x5c042c3d0b69ab95d7427175117c75218c6efd6b
- `ProofPaySettlement`: https://creditcoin-testnet.blockscout.com/address/0xff70c845295dbda896207a56e143c4677588b311
- Testnet deployment record: `deployments/testnet.json`
- Live workflow record: `evidence/live-testnet.json`
- Five-minute presentation flow: `docs/submission/demo-script.md`
