# ProofPay Product Design

**Date:** 2026-08-20
**Status:** Approved design
**Hackathon:** BUIDL CTC 2026 Fall — BUIDL For The Real World
**Primary track:** RWA
**Core protocol:** Attestcoin Protocol on Creditcoin

## 1. Product Definition

ProofPay is a non-custodial stablecoin payment operations platform for crypto-native agencies and remote teams that receive payments from international clients and pay international contractors. It connects real-world commercial obligations to cryptographically verified source-chain payments.

ProofPay's initial customer profile is an organization that:

- receives USDC directly to a wallet;
- processes 20–200 payments per month;
- reconciles payments with an explorer, spreadsheet, or another manual process; and
- has an owner or operations person responsible for payment reconciliation.

ProofPay does not hold, exchange, lend, or invest customer funds. It verifies whether a source-chain stablecoin transaction satisfies the settlement terms of an obligation registered on Creditcoin.

### Product surfaces

- **Landing page:** positioning, workflow, security model, pricing, and calls to action.
- **Web platform:** invoices, payroll, reconciliation, ledger, reports, and organization settings.
- **Browser extension:** transaction capture and contextual verification from the current page.
- **Public receipt:** shareable proof of settlement that does not require an account.

### User roles

- **Owner:** manages the organization, roles, wallets, and sensitive settings.
- **Operator:** manages invoices, payroll, reconciliation, and reports.
- **Viewer:** read-only access to organization records.
- **Client:** pays an invoice without needing a ProofPay account.
- **Contractor:** receives payroll without needing a ProofPay account.

## 2. Scope

### Hackathon release: ProofPay Alpha

Alpha must deliver three working vertical workflows using real Sepolia transactions, Attestcoin proofs, and Creditcoin USC testnet state changes.

#### 2.1 Cross-chain invoice settlement

1. An operator creates and publishes an invoice.
2. ProofPay registers its payment commitment on Creditcoin.
3. A client pays USDC on Sepolia using any compatible wallet.
4. The transaction hash is submitted from the web platform or extension.
5. Attestcoin proves the source transaction.
6. `ProofPaySettlement` verifies transaction success and payment semantics.
7. The invoice becomes settled, a receipt is emitted, and a balanced journal is posted.

#### 2.2 Attested payroll batch

1. An operator creates a pay run and adds contractor pay items.
2. The owner approves the pay run.
3. The organization executes one USDC transaction through `BatchPay` on Sepolia.
4. Attestcoin proves the transaction and its receipt.
5. `ProofPaySettlement` validates every expected transfer.
6. The pay run becomes settled only when every committed transfer is present and valid; otherwise the proof is rejected and the pay run remains unresolved.

#### 2.3 Automated reconciliation and audit reporting

1. An operator submits a transaction hash.
2. ProofPay verifies it through Attestcoin.
3. Deterministic rules match it against an open invoice or payroll obligation.
4. Exact matches settle; mismatches create explicit exceptions.
5. Confirmed settlements post double-entry journals.
6. The operator generates a period report linked to settlement receipts. Report-hash anchoring is a post-Alpha extension and is not required for the hackathon release.

Supported exceptions are `NO_MATCH`, `WRONG_TOKEN`, `WRONG_RECEIVER`, `UNDERPAID`, `OVERPAID`, `DUPLICATE_TRANSACTION`, `EXPIRED_OBLIGATION`, and `FAILED_SOURCE_TRANSACTION`.

### Explicit non-goals for Alpha

- fiat or bank payments;
- custody, exchange, or off-ramp services;
- lending, credit scoring, or yield;
- tax calculation or filing;
- KYC provision;
- full ERP accounting;
- unsupported source chains;
- a ProofPay token;
- autonomous AI settlement decisions.

### Product roadmap

**Beta, 0–3 months:** multi-organization support, production role-based access, approval workflows, CSV imports and exports, public API, webhooks, accounting integrations, monitoring, and privacy review.

**Commercial, 3–12 months:** recurring invoices, scheduled payroll, payment reminders, multi-currency accounting, supported-chain expansion following Attestcoin, ERP and marketplace integrations, enterprise audit controls, and usage billing.

## 3. Product Architecture

ProofPay uses a hybrid architecture. The web platform is the operations center, and the Manifest V3 extension is a contextual companion. Both use the same API, worker, contracts, and domain rules.

```text
Web Dashboard ─┐
               ├── API ── Verification Worker ── Attestcoin Proof API
Extension ─────┘                    │
                                   ▼
Sepolia ───── proof ───── Creditcoin ProofPaySettlement
                                   │
                                   ▼
                            Event Indexer
                                   │
                                   ▼
                         Ledger + Reporting
```

### 3.1 Web platform

The web application contains the landing page, authenticated organization workspace, public receipts, and API routes. Primary workspace navigation is Overview, Invoices, Payroll, Reconciliation, Ledger, Reports, and Settings.

### 3.2 Browser extension

The extension uses the Chrome Side Panel and supports four states: detect transaction, match obligation, verify progress, and show result. It reads only text selected through explicit user action. It does not inject a wallet provider, request seed phrases, or reproduce the full dashboard.

### 3.3 API

The API provides organization, invoice, pay-run, verification-job, reconciliation, ledger, report, and receipt endpoints. Every mutation that can create financial or proof state requires an idempotency key.

The API remains inside the web application for Alpha. A separate API service is added only when deployment or scaling evidence requires one.

### 3.4 Verification worker

The worker validates the source reference, waits for the required attestation, retrieves the Merkle and continuity proof, submits the proof to Creditcoin, confirms the resulting event, and records retryable or terminal failures.

Jobs live in PostgreSQL with leases, bounded retries, and idempotent handlers. Alpha does not add Redis.

### 3.5 Event indexer

The indexer consumes finalized `ProofPaySettlement` events and updates the database read model. A periodic reconciliation pass repairs missed events. Creditcoin events, not API responses, authorize final settlement state and ledger posting.

## 4. Contracts and Attestcoin Integration

### 4.1 Sepolia `BatchPay`

`BatchPay` executes a bounded list of ERC-20 transfers in one transaction and emits a pay-run identifier. It accepts only configured token addresses and rejects empty or malformed batches.

### 4.2 Creditcoin `ProofPaySettlement`

The contract registers invoice and payroll commitments, calls the Attestcoin native verifier at `0x0FD2`, decodes the verified EVM transaction and receipt, validates business semantics, enforces replay protection, changes obligation state, and emits immutable settlement receipts.

For every settlement it verifies:

- source chain key;
- valid Merkle and continuity proof;
- successful source transaction receipt;
- allowlisted token contract address;
- expected `Transfer` event signature;
- expected receiver and amount;
- obligation expiry and current state;
- invoice or pay-run commitment; and
- an unused replay key.

The contract never trusts token symbols or a backend-provided `settled` flag.

### 4.3 Replay protection

Replay identity is derived from `chainKey`, `blockHeight`, and `transactionIndex`. The onchain mapping is authoritative. The database adds unique constraints as defense in depth.

### 4.4 Contract lifecycle

Alpha uses non-upgradeable, versioned deployments. A narrowly scoped owner can configure allowlisted test tokens and pause new settlement processing during an emergency. Historical receipts remain readable while paused.

## 5. Data Model and State Machines

The explicit entities are Organization, Member, Counterparty, Wallet, Invoice, PayRun, PayItem, VerificationJob, Settlement, ReconciliationException, LedgerAccount, JournalEntry, JournalLine, and Report.

Invoice and payroll share settlement services but remain explicit domain entities.

### Invoice states

```text
DRAFT → OPEN → PROOF_PENDING → SETTLED
                 │
                 └─ mismatch → OPEN + exception
OPEN → EXPIRED
DRAFT/OPEN → VOID
```

`SETTLED`, `EXPIRED`, and `VOID` are terminal.

### Payroll states

```text
DRAFT → APPROVED → PROOF_PENDING → SETTLED
                             └──→ FAILED
```

Alpha payroll batches are atomic. Every committed transfer must be present and valid before the pay run and all pay items become `SETTLED`. A failed or incomplete batch settles nothing; partial payroll settlement is deferred until a real customer workflow requires it.

### Verification-job states

```text
QUEUED
→ WAITING_ATTESTATION
→ PROOF_READY
→ SUBMITTED_TO_CREDITCOIN
→ CONFIRMED
```

Failures are either `RETRYABLE_FAILED` for unavailable proofs, transient RPC errors, or interrupted workers, or `TERMINAL_FAILED` for invalid proof material or invalid transaction semantics.

### Settlement immutability

A Settlement is created only after a finalized Creditcoin contract event. It records source transaction identity, obligation identity, token, sender, receiver, amount, and Creditcoin receipt reference. It is immutable. Corrections use adjustment journals rather than receipt mutation.

## 6. Accounting

ProofPay maintains an operational double-entry ledger in PostgreSQL. Every journal must have at least two lines and satisfy `totalDebit == totalCredit` inside one database transaction.

Example invoice settlement:

```text
Debit  Stablecoin Receivable Clearing
Credit Accounts Receivable
```

Example payroll settlement:

```text
Debit  Payroll Expense
Credit Stablecoin Treasury
```

Each settlement maps to exactly one primary journal entry. Idempotency and unique constraints prevent duplicate posting. Reports are generated from journals and linked settlement metadata, not from mutable UI totals.

For invoices, an exact payment settles normally. An overpayment settles the expected invoice amount and creates an `OVERPAID` exception for the excess; ProofPay never issues an automatic refund. An underpayment does not settle the invoice.

## 7. Security and Trust Model

ProofPay is non-custodial. Source-chain payments move directly between payer and receiver wallets. The extension and backend never hold user funds or private keys.

### Authentication and authorization

- Alpha authenticates organization users through wallet signatures.
- Sign-in nonces are one-time and expire.
- Sessions use secure HTTP-only cookies.
- Sensitive receiver or role changes require owner authorization and a fresh signature.
- Audit logs record material organization changes.

### Relayer

Alpha uses one Creditcoin relayer for gas-sponsored registration and proof submission. The relayer cannot transfer user funds. Its actions are contract-limited, rate-limited, separately credentialed, and pausable. Production key storage moves to a managed key service.

### Extension permissions

Permissions are limited to `activeTab`, `contextMenus`, `sidePanel`, and `storage`. There are no wildcard host permissions, remote executable code, browsing-history access, or wallet injection.

### Privacy

Only obligation commitments, payment terms required for verification, source transaction identity, and receipt references are public. Names, email addresses, invoice descriptions, payroll memos, and invoice documents remain offchain. Public receipts use opaque identifiers and reveal only explicitly public settlement data.

### Operational failure handling

- Unavailable attestation: wait and retry with a bound.
- RPC or proof API timeout: retry with backoff.
- Worker interruption: reclaim the job after its lease expires.
- Uncertain Creditcoin submission: check chain state before resubmitting.
- Indexer lag: replay events from the last finalized cursor.
- Ledger failure: retain the valid settlement and idempotently retry journal posting.
- Emergency pause: reject new settlement processing without hiding historical receipts.

## 8. UI/UX Direction

ProofPay uses an institutional Web3 visual language: graphite surfaces, cool-white text, electric cyan actions, mint settlement states, amber pending states, and coral-red exceptions. Gradients are limited to the hero, primary calls to action, and proof visualization. Financial data remains visually dominant.

The landing page presents the problem before protocol jargon, followed by the invoice-to-receipt flow, the three workflows, manual-versus-ProofPay comparison, trust architecture, dashboard preview, pricing, security, and calls to action.

The dashboard uses a compact sidebar, clear tables, proof activity, outstanding receivables, payroll due, reconciliation exceptions, and network health. Every settlement displays this progress sequence:

```text
Transaction found
→ Source block confirmed
→ Attestcoin proof generated
→ Semantics validated
→ Creditcoin receipt finalized
→ Ledger posted
```

Every status uses text and icons in addition to color. Interfaces provide keyboard navigation, visible focus, semantic HTML, AA contrast, reduced-motion support, copy actions, and explorer links. Landing and public receipts are mobile-first; data-heavy operations are desktop-first and remain usable on smaller screens.

Implementation uses shared React primitives, CSS variables, native CSS, and the smallest dependency set that meets accessibility and interaction requirements. No animation or theme framework is added for Alpha.

## 9. Business Model

ProofPay uses subscription plus fixed usage. It does not charge a percentage of customer funds.

Initial pricing hypotheses:

- **Free:** one user and five settlements per month.
- **Team:** $49/month, five users, and 200 settlements.
- **Growth:** $149/month, 20 users, 1,000 settlements, API, and webhooks.
- **Enterprise:** negotiated volume, controls, and service levels.

These prices are validation hypotheses rather than proven willingness to pay.

Initial acquisition is founder-led with 5–10 crypto-native agencies. The free extension acts as an acquisition surface, and public receipts create recipient-driven discovery. API and accounting integrations become the later distribution channel.

The long-term moat is the settlement receipt registry, proven Attestcoin contract logic, reconciliation history, integrations, audit history, and workflow switching cost—not the extension UI.

Pilot success requires at least five active organizations, 100 real settlements, three returning organizations, two organizations willing to pay, and a 50% reduction in reconciliation time.

## 10. Repository Shape

```text
proofpay/
├─ apps/
│  ├─ web/
│  ├─ extension/
│  └─ worker/
├─ packages/
│  ├─ domain/
│  ├─ database/
│  ├─ attestcoin/
│  └─ ui/
├─ contracts/
│  ├─ source/
│  ├─ creditcoin/
│  └─ test/
├─ docs/
└─ package.json
```

Generic, verified Attestcoin plumbing from the archived project may be ported only after review. Lending, risk scoring, policy-engine, decision-engine, and old UI code are excluded.

## 11. Verification Strategy

### Contracts

Unit and fuzz tests cover valid settlement, failed source transactions, wrong token, wrong receiver, underpayment, overpayment policy, expiry, duplicate proof, complete and incomplete payroll batches, malformed logs, unauthorized registration, and emergency pause.

Required invariants:

- one replay identity cannot produce more than one settlement;
- a settled obligation cannot return to an open state;
- only verified successful source transactions can settle obligations.

### Domain and database

Tests cover state transitions, reconciliation matching, idempotency, balanced journals, report totals, and pay-item state. Database constraints must reject unbalanced or duplicate financial records where the database can enforce the rule directly.

### API, worker, and indexer

Integration tests cover request creation, idempotency, waiting for attestations, retry behavior, relayer submission, event indexing, worker restart, expired leases, and read-model repair.

### Web and extension

Tests cover critical forms, invoice and payroll tables, proof progress, exception states, selected-text transaction extraction, keyboard operation, and responsive critical paths.

### Live rehearsal

The final rehearsal records explorer and contract evidence for:

1. one successful invoice settlement;
2. one successful batch payroll settlement; and
3. one rejected underpayment or duplicate transaction.

## 12. Deployment and Observability

Alpha deploys one web application, one worker process, one PostgreSQL database, Sepolia source contracts, the Creditcoin USC testnet settlement contract, and an unpacked Manifest V3 extension. Chrome Web Store approval is not a submission dependency.

Operational visibility includes API health, worker heartbeat, job counts by state, proof latency, Creditcoin submissions, indexer lag, and ledger-posting failures. Structured logs carry one correlation identifier from verification request through settlement and journal posting.

## 13. Hackathon Submission and Demo

The demonstration is evidence-first and fits within five minutes:

1. Create an invoice.
2. Pay USDC on Sepolia.
3. Capture the transaction from a page with the extension.
4. Show Attestcoin proof progress and the Creditcoin receipt.
5. Execute and verify a batch payroll.
6. Show the resulting ledger and report.
7. Submit an underpayment or duplicate and show deterministic rejection.

Submission assets include the working testnet deployment, repository and README, technical architecture, Attestcoin integration explanation, threat model, API documentation, contract addresses, transaction evidence, deck or whitepaper PDF, and demo video.

## 14. Definition of Done

ProofPay Alpha is complete when:

- all three workflows function end to end;
- the proof path uses real Sepolia and Creditcoin USC testnet transactions;
- contracts validate source receipt success and payment semantics;
- negative paths and replay protection are demonstrated;
- the ledger remains balanced and idempotent;
- landing, dashboard, extension, and public receipt are responsive and accessible;
- test suites pass;
- deployments expose health and proof progress;
- no production path depends on hardcoded proof outcomes or fake settlement state;
- no secrets are committed; and
- submission documentation and media are complete.

## 15. Implementation Constraint: Ponytail Full

Implementation follows Ponytail full:

- reuse verified code before writing replacements;
- prefer standard library, browser APIs, CSS, database constraints, and existing dependencies;
- keep the API inside the web app for Alpha;
- use PostgreSQL jobs before adding Redis;
- avoid proxies, custom workflow engines, speculative services, and premature abstractions;
- never simplify away trust-boundary validation, financial error handling, accessibility, or runnable checks.
