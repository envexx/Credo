# Credo Pitch Deck

This is the approved narrative for a 10–12 slide investor or hackathon deck. Claims marked **Hypothesis** must not be presented as traction or verified market data. Repositioned 2026-08-22 per `docs/win-pattern-review.md` (Archetype A: one primitive, sponsor as architectural dependency).

## Slide 1 — Cover

**Credo**  
The verifiable settlement evidence layer for stablecoin business payments.

Invoice, payroll, reconciliation, and accounting evidence — connected by verifiable cross-chain settlement that no one has to trust us to believe.

## Slide 2 — The problem

Stablecoin payments move quickly, but business operations around them remain fragmented.

- A transaction hash does not explain which invoice or payroll obligation was paid.
- Finance teams manually match wallets, amounts, recipients, and accounting records.
- Screenshots and database flags are weak evidence for auditors and counterparties.
- Cross-chain verification introduces additional RPC, indexing, and trust assumptions.

## Slide 3 — The insight

Businesses do not only need payment execution. They need **verifiable payment meaning**.

Credo turns a source-chain stablecoin transaction into cryptographically verifiable business evidence: an obligation is registered on Creditcoin, the payment is proven through Attestcoin, and settlement is finalized on-chain — after which reconciliation, a balanced double-entry ledger, and public receipts are derived from the finalized event.

**The core claim:** a business obligation is settled *only* when a Creditcoin contract event says so. The database does not decide whether something was paid; the settlement contract does.

## Slide 4 — The primitive (one workflow, fully working)

Credo is not a feature suite. It is one primitive other systems can build on:

```text
Business Obligation → Payment → Attestcoin Proof → On-Chain Settlement → Evidence
```

1. Create an invoice or payroll obligation (bound to token, receiver, amount, expiry, commitment, source chain, source transaction).
2. Approve it with wallet authentication.
3. Pay USDC directly from the payer wallet.
4. Verify the Ethereum transaction through Attestcoin (Merkle + continuity proof).
5. Finalize the settlement on Creditcoin — the contract invokes the native USC v2 verifier (`0x0FD2`), which runs inside the Creditcoin execution environment.
6. Reconciliation, balanced ledger entries, reports, and a public receipt are derived from the finalized event.

Every output downstream of the primitive — reconciliation, accounting, receipts — is a *consequence* of the on-chain settlement event, not a separate feature.

## Slide 5 — What works now

- One end-to-end primitive: invoice settlement and atomic multi-recipient payroll.
- Automatic reconciliation, double-entry ledger, reports, and public receipts derived from finalized events.
- Wallet authentication and wallet-signed USDC payment.
- Manifest V3 browser companion for transaction capture.
- Three real testnet paths: invoice settled, payroll settled, underpayment rejected.
- Negative-path rejection is real: underpayment (1.0 vs 2.0 USDC) reverts on-chain — replay, wrong-token, wrong-recipient, expiry, and failed-receipt rejection all covered.

Demo rule: open the public explorers and canonical evidence file. Do not substitute screenshots for verifiable transactions.

## Slide 6 — Why the architecture matters

| Layer | Responsibility |
|---|---|
| Ethereum Sepolia | Source USDC transfer and atomic batch payment |
| Attestcoin | Source-chain inclusion and continuity proof |
| Creditcoin CC3 | Canonical obligation validation and settlement event |
| Credo | Business workflow, reconciliation, accounting, and receipts |

**Sponsor dependency test:** remove Attestcoin and the core product breaks — no proof, no native verification, no on-chain settlement. Attestcoin is an architectural dependency, not a logo on the slide.

## Slide 7 — Initial customer

The first target is a crypto-native organization that already pays global contributors in stablecoins and currently reconciles those payments manually.

Priority design partners:

- Web3 agencies and distributed startups.
- DAO contributor operations.
- Treasury and accounting operators.
- Contractor platforms with stablecoin payouts.

The first wedge is verifiable settlement evidence, not a general-purpose accounting suite.

## Slide 8 — Business model

**Hypothesis:** subscription software priced by operational complexity, with no custody and no percentage taken from customer funds.

| Plan | Intended customer | Proposed value |
|---|---|---|
| Free | Small teams evaluating Credo | Limited invoices and public receipts |
| Team | Active distributed teams | Payroll, reconciliation, approvals, and exports |
| Growth | Platforms and treasury operators | API, webhooks, policy controls, and multiple organizations |
| Enterprise | Regulated or high-volume operators | SLA, custom controls, deployment and compliance support |

Exact prices remain unset until willingness-to-pay interviews and three pilots are complete.

## Slide 9 — Defensibility

- **Primitive, not app:** one verifiable settlement evidence capability that lending protocols, AI financial agents, auditors, and accounting systems can consume — the same pattern as TapeDrive, deBridge, or Clockwork.
- End-to-end payment semantics rather than transaction monitoring alone.
- Verifiable source-chain proof connected to canonical settlement authority on Creditcoin.
- Operational data model linking obligations, approvals, payments, settlement, and accounting.
- Public evidence and non-custodial architecture reduce trust requirements.
- Workflow integrations and historical reconciliation data create practical switching costs.

Do not claim a moat from smart contracts alone; the durable advantage must come from reliable operations, integrations, and customer workflow adoption.

## Slide 10 — Go-to-market

1. Recruit three to five design partners from crypto-native finance teams.
2. Run their real workflow on testnet and measure manual work removed.
3. Convert successful pilots to a paid Team plan.
4. Add accounting exports and APIs requested by repeated customer evidence.
5. Begin guarded mainnet operation after security and legal gates pass.

**Mainnet readiness (FACT, verified 2026-08-22):** the sponsor's mainnet rail is already live — USC/Attestcoin readability has run on Creditcoin mainnet since 18 June 2026. Credo's gate to mainnet is product readiness (audit, operations, legal, guarded pilot), not waiting on the sponsor.

Primary success metric: percentage of payment obligations reconciled without manual intervention.

## Slide 11 — Roadmap and milestones

- Now: public testnet Beta with real settlement evidence.
- Next: reliable hosted staging, security hardening, and design-partner pilots.
- Then: audited Production Candidate with operational controls.
- Later: low-limit guarded mainnet — enabled by the already-live USC mainnet rail — and paid customer conversion.

Every phase has objective exit criteria in `docs/roadmap.md`.

## Slide 12 — Ask

Current ask:

- Three to five design partners with recurring stablecoin invoice or payroll workflows.
- Security and smart-contract audit partners.
- Creditcoin and Attestcoin ecosystem support for production reliability (CEIP fast-track alignment).
- Introductions to crypto-native finance and treasury operators.

Funding amount and valuation are intentionally omitted until pilot scope, operating jurisdiction, audit cost, and twelve-month budget are defined.

## Proof appendix

- `BatchPay`: https://sepolia.etherscan.io/address/0x5c042c3d0b69ab95d7427175117c75218c6efd6b
- `ProofPaySettlement`: https://creditcoin-testnet.blockscout.com/address/0xff70c845295dbda896207a56e143c4677588b311
- Testnet deployment record: `deployments/testnet.json`
- Live workflow record: `evidence/live-testnet.json`
- Win-pattern review: `docs/win-pattern-review.md`
- Five-minute presentation flow: `docs/submission/demo-script.md`
