# Credo RWA Settlement and Eligibility Design

**Date:** 24 August 2026  
**Status:** Approved design  
**Product stage:** Public testnet beta  
**Primary objective:** Make Credo a competitive BUIDL CTC RWA submission and a credible foundation for a post-hackathon product.

## 1. Product decision

Credo is the **verifiable settlement and eligibility layer for business receivables**.

Credo turns an invoice receivable into a registered business obligation, observes a non-custodial source-chain payment, verifies it through Attestcoin, finalizes the settlement on Creditcoin, and exposes the result as reusable accounting and financing evidence.

The canonical message is:

> Register the obligation. Pay on Ethereum. Prove through Attestcoin. Settle and reuse the evidence on Creditcoin.

The product does not claim that an invoice is a transferable security or that technical financing eligibility establishes legal ownership, enforceability, or underwriting approval.

## 2. Product hierarchy

### 2.1 Core primitive

```text
receivable obligation
  → source-chain payment
  → Attestcoin proof
  → Creditcoin settlement
  → public settlement evidence
```

Invoice receivable settlement is the primary wedge and canonical demo.

### 2.2 Reference applications

- Invoice operations
- Atomic payroll
- Reconciliation
- Double-entry ledger
- Public receipts
- Browser companion

These surfaces demonstrate uses of the settlement primitive. They do not compete with the primitive for the main product narrative. Payroll remains proof that the primitive supports more than one type of business obligation.

### 2.3 External consumer

A minimal financing-eligibility consumer demonstrates that another system can reuse Credo evidence without trusting Credo's UI or internal status flags.

The consumer is not a lending market, liquidity pool, underwriting engine, or receivable marketplace.

## 3. Trust and authority

The finalized Creditcoin settlement event is the settlement authority.

Credo must not treat any of the following as final settlement:

- API success responses
- source transaction hashes by themselves
- frontend status
- database status before finalized event application
- screenshots
- worker submission success

Attestcoin USC v2 at native verifier `0x0FD2` verifies the source transaction proof. Credo's settlement contract must additionally enforce the business semantics already defined by the product: source chain, successful receipt, expected token, expected receiver, required amount, expiry, commitment, transaction identity, and replay protection.

Removing Attestcoin must break the canonical settlement path. There is no trusted or mocked substitute in the submission flow.

## 4. Financing-eligibility consumer

### 4.1 Input

The consumer accepts Credo `PublicEvidence` with `schemaVersion: "1.0"` from the existing account-free evidence API.

Required evidence properties:

- `status` is `SETTLED`
- `obligationKind` is `INVOICE`
- `verification.mechanism` is `attestcoin-usc-v2`
- source transaction hash is a valid 32-byte EVM transaction hash
- Creditcoin transaction hash is a valid 32-byte EVM transaction hash
- `amountAtomic` is a positive integer string
- `ledger.posted` is `true`
- `ledger.balanced` is `true`
- debit and credit totals are equal and positive

### 4.2 Output

```ts
type FinancingEligibility =
  | {
      decision: "ELIGIBLE_FOR_FINANCING";
      evidenceToken: string;
      reasonCodes: [];
    }
  | {
      decision: "INELIGIBLE";
      evidenceToken?: string;
      reasonCodes: string[];
    };
```

Reason codes are stable, deterministic, and machine-readable. At minimum they distinguish unsupported schema, wrong obligation kind, unsettled evidence, unsupported verification mechanism, malformed hashes, invalid amount, missing ledger, and unbalanced ledger.

### 4.3 Operational failures

Network failure, timeout, invalid JSON, and upstream unavailability are operational errors. They must not be converted into `INELIGIBLE`, because unavailable evidence is not evidence of financial risk.

### 4.4 Implementation boundary

Use the existing domain package, Node's native `fetch`, and explicit validation. Add no database, service, framework, or dependency. Add no endpoint unless the existing public evidence API cannot support the consumer.

The delivered surface is one deterministic policy module, one table-driven test file, and one CLI example that prints JSON.

## 5. Canonical demo

The primary demonstration is a single receivable lifecycle:

```text
create receivable
  → publish immutable obligation
  → payer signs USDC payment
  → Attestcoin proof progresses
  → Creditcoin emits SETTLED
  → balanced journal is posted
  → external consumer returns ELIGIBLE_FOR_FINANCING
```

The target judge-visible sequence is 90 seconds. It must make three facts obvious:

1. Credo never holds the payer's funds.
2. Attestcoin is the state-transition gate.
3. Settlement evidence is reusable outside Credo.

The negative path shows an underpayment producing a deterministic rejection or reconciliation exception. Payroll appears afterward as a second reference workflow, not as part of the main sequence.

## 6. Narrative system

Every public surface follows the same order:

1. A stablecoin transfer proves money moved, not which business obligation it settled.
2. An invoice receivable is a real-world business asset and obligation that requires verifiable lifecycle management.
3. Credo binds the receivable to its token, receiver, amount, expiry, and commitment.
4. Attestcoin proves the source-chain transaction through USC v2.
5. The Creditcoin contract validates business semantics and emits the authoritative settlement event.
6. Reconciliation, accounting, public receipt, and financing eligibility derive from that event.

Recommended landing hero:

> **The verifiable settlement layer for business receivables.**  
> Register the obligation. Pay on Ethereum. Prove through Attestcoin. Settle and reuse the evidence on Creditcoin.

Landing page, README, whitepaper, pitch materials, demo scripts, metadata, and submission copy must not use conflicting product positions.

## 7. BUIDL CTC submission compliance

The repository and submission package must make the following directly verifiable:

- Attestcoin is a core functional dependency.
- Integration code and relevant contract functions are linked explicitly.
- Technical documentation describes the complete proof lifecycle.
- Contracts are deployed on public testnets.
- Canonical source and Creditcoin transaction links are present.
- A negative-path transaction or reproducible artifact is present.
- The repository contains a complete README.
- The RWA argument explicitly identifies receivable lifecycle management.
- Project description and Attestcoin integration summary are ready for the submission form.
- Deck or whitepaper and prototype video are available.
- The canonical path contains no fake proof or trusted settlement bypass.
- Test, deployment, and live-evidence claims point to reproducible artifacts.
- Original-work and hackathon-period requirements are documented truthfully.
- Team identity, residence, citizenship, contact, resume, and similar administrative fields remain owner-provided; the software and documentation must not invent them.

## 8. Verification and release gate

The release gate is:

```text
pnpm test
pnpm typecheck
pnpm build
forge test --root contracts -vv
consumer success fixture
consumer negative fixtures
fresh live rehearsal or verification of canonical evidence
git diff --check
secret scan
submission checklist complete
```

If Foundry, testnet, RPC, proof service, or another required dependency is unavailable, the gate is reported as pending or blocked. Previous evidence may be cited with its date, but unavailable checks are never represented as freshly passing.

## 9. Product maturity gates

### Gate 0 — Hackathon-ready

- Real Attestcoin flow
- Canonical receivable demo
- Consistent RWA narrative
- Public evidence consumer
- Complete submission artifacts

### Gate 1 — Design-partner pilot

- Three organizations run testnet receivable workflows
- At least ten receivables settle successfully
- Underpayment, replay, and worker-recovery paths are exercised
- Reconciliation effort before and after Credo is recorded
- Design-partner feedback and willingness-to-pay evidence are documented

### Gate 2 — Production candidate

- Independent application and contract security review
- Multisig or managed relayer and administrative keys
- Backup and recovery drill
- RPC failover and hosted alerting
- Documented retention and privacy policy
- Legal analysis for the first operating jurisdiction and customer segment

### Gate 3 — Guarded mainnet pilot

- Transaction and value caps
- Allowlisted pilot organizations
- Incident stop without settlement-proof bypass
- Daily reconciliation monitoring
- Post-pilot security review

### Gate 4 — Commercial product

- Paid design partners
- Accounting or ERP integrations backed by observed demand
- Additional tokens and chains only after usage justifies them

## 10. Product metrics

Primary metrics:

- Percentage of receivables reconciled without manual intervention
- Time from source payment finality to finalized reusable evidence
- Number of settlements independently verified by consumers
- Duplicate and replay attempts prevented
- Worker recovery success rate
- Active design partners
- Demonstrated willingness to pay

Vanity metrics such as page views, generated invoices without payment, or feature count do not determine product readiness.

## 11. CEIP and grant narrative

Credo's investment case is:

> Credo turns Attestcoin into reusable business settlement infrastructure. One verified receivable can drive reconciliation, accounting, audit, and financing eligibility without trusting Credo's database.

Grant or investment use is directed toward security review, pilot execution, managed keys, recovery, observability, legal analysis, and integrations requested by real users.

## 12. Explicit non-goals for this phase

- Lending pool
- Receivable marketplace
- Transferable invoice NFT
- Governance or utility token
- AI underwriting or autonomous financial decisions
- Multi-chain abstraction beyond the proven source path
- ERP integrations without design-partner demand
- Legal claims that technical evidence transfers or guarantees receivable rights

These items require separate evidence, design approval, security analysis, and implementation plans.

## 13. Success criteria

This design is complete when:

1. The financing-eligibility consumer accepts valid canonical invoice evidence and rejects invalid evidence deterministically.
2. Public narratives consistently lead with business receivable settlement.
3. The canonical demo finishes at reusable financing eligibility rather than stopping at an internal dashboard status.
4. Submission documentation maps every CTC requirement to a concrete artifact or an explicit owner-provided field.
5. Existing invoice, payroll, reconciliation, ledger, receipt, and extension behavior remains intact.
6. No new dependency or speculative subsystem is introduced.
