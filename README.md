<div align="center">

<img src="logo/Logo.png" alt="Credo" width="110" />

# Credo

### The Verifiable Settlement Layer for Business Receivables

**Receivable obligation · Attestcoin proof · Creditcoin settlement · Reusable evidence**

Powered by **verifiable cross-chain settlement** through
**Attestcoin Protocol × Creditcoin**

<br />

[![Status](https://img.shields.io/badge/status-Public_Testnet_Beta-0ea5e9?style=for-the-badge)](#live-testnet-evidence)
[![BUIDL CTC](https://img.shields.io/badge/BUIDL_CTC_2026-RWA_Track-312e81?style=for-the-badge)](#built-for-buidl-ctc-2026)
[![Attestcoin](https://img.shields.io/badge/Attestcoin-Creditcoin-22c55e?style=for-the-badge)](#attestcoin--creditcoin)
[![Release](https://img.shields.io/badge/release-v0.2.0--beta.1-64748b?style=for-the-badge)](#)
[![Tests](https://img.shields.io/badge/tests-150%2B_green-22c55e?style=for-the-badge)](#verification)

<br />

> **Register the obligation. Pay on Ethereum. Prove through Attestcoin.
> Settle and reuse the evidence on Creditcoin.**

</div>

---

## The Problem

Stablecoins solved the **movement of money**.

They did not prove which **real-world business receivable** a payment settled.

A business can send USDC globally in seconds, but finance teams still need to answer:

> **What was this payment for?**

> **Was the correct invoice actually paid?**

> **Did every contractor receive the exact payroll amount?**

> **Can accounting prove settlement without trusting our database?**

> **Can an auditor verify the payment independently?**

Today, those answers are often reconstructed manually from:

* transaction hashes,
* wallet addresses,
* spreadsheets,
* screenshots,
* internal database flags,
* accounting systems,
* and human reconciliation.

A transaction hash proves that **something happened**.

It does not prove that a specific **business obligation was correctly settled**.

---

# Credo Changes That

Credo manages the settlement lifecycle of an invoice receivable: the business obligation is registered on Creditcoin, paid non-custodially on Ethereum, proven through Attestcoin, and finalized as reusable accounting and financing evidence. Credo does not claim to transfer legal ownership of the receivable or provide underwriting approval.

Credo creates a verifiable connection between:

```text
Business Obligation
        ↓
Payment Intent
        ↓
Stablecoin Transaction
        ↓
Cross-Chain Proof
        ↓
On-Chain Settlement
        ↓
Accounting Evidence
```

Every obligation is bound to its:

* token,
* receiver,
* expected amount,
* expiry,
* commitment,
* source chain,
* and source transaction.

Credo then uses **Attestcoin Protocol on Creditcoin** to verify the originating payment and finalize settlement on-chain.

### The database does not decide whether something was paid.

### The settlement contract does.

---

## One Settlement Layer. Four Business Workflows.

|    | Capability              | What Credo does                                                                                            |
| -- | ----------------------- | ---------------------------------------------------------------------------------------------------------- |
| 🧾 | **Invoice Settlement**  | Publish an immutable obligation → customer pays USDC from their own wallet → Credo verifies and settles it |
| 👥 | **Atomic Payroll**      | Execute one `BatchPay` transaction for multiple contractors with all-or-nothing payment semantics          |
| 🔁 | **Auto-Reconciliation** | Match transactions against obligations deterministically and surface mismatches as explicit exceptions     |
| 📒 | **Accounting Evidence** | Generate balanced double-entry journals only from finalized settlement events                              |
| 🔗 | **Public Receipts**     | Create account-free, independently verifiable settlement records                                           |
| 🧩 | **Browser Companion**   | Capture explorer transactions directly into the Credo workflow through a Manifest V3 extension             |

---

# Why Credo Matters

Traditional payment software usually treats the database as the final source of truth.

Credo separates:

```text
Payment Execution
        from
Settlement Verification
        from
Accounting Representation
```

That distinction matters.

A backend may crash.

A webhook may fail.

A database may be changed.

An API may return an incorrect status.

But a verified settlement event emitted on Creditcoin can be independently checked.

> **Credo turns settlement from a database claim into cryptographic evidence.**

---

# How It Works

```mermaid
flowchart LR
    A["1. Business creates obligation"] --> B["2. Payer signs USDC payment"]
    B --> C["3. Source transaction finalized"]
    C --> D["4. Credo requests Attestcoin proof"]
    D --> E["5. Proof submitted to Creditcoin"]
    E --> F["6. USC v2 verifies source payment"]
    F --> G["7. Settlement event emitted"]
    G --> H["8. Ledger + reconciliation updated"]
    H --> I["9. Verifiable receipt available"]

    style A fill:#111827,color:#fff
    style E fill:#312e81,color:#fff
    style F fill:#166534,color:#fff
    style G fill:#0f766e,color:#fff
```

### Settlement authority

**The Creditcoin settlement event is the final authority.**

Not:

```text
❌ API response
❌ webhook
❌ browser state
❌ screenshot
❌ database status
```

Credo only transitions an obligation into a finalized state after the expected on-chain settlement event is observed.

---

# Live Testnet Evidence

Credo is not only an architecture proposal.

The complete flow has been executed end-to-end across:

```text
Ethereum Sepolia
      ↓
Attestcoin Proof
      ↓
Creditcoin CC3
```

**Verification date:** August 21, 2026
**Environment:** Public testnet
**Evidence:** Independently inspectable through public block explorers

---

## ✅ Invoice Settlement

**Expected:** `5.0 USDC`

| Step                  | Transaction                                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Source payment        | [`0x232c00…cf11c`](https://sepolia.etherscan.io/tx/0x232c0029c9fe8c9d6abece160c0ae024dc3290a9c47ff84dac4e37bbba4cf11c)               |
| Creditcoin settlement | [`0x88cb6e…4cd59f`](https://creditcoin-testnet.blockscout.com/tx/0x88cb6e21169f1b80f043f66fbeff36c13ccdd2f95aaf34243295e7a08b4cd59f) |
| Final state           | **✅ `SETTLED`**                                                                                                                      |

---

## ✅ Atomic Payroll

**Payments:** `1.0 USDC + 2.0 USDC`

| Step                  | Transaction                                                                                                                            |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Source payment        | [`0xab7d15…986e8af`](https://sepolia.etherscan.io/tx/0xab7d15355d60880211b572ff6cf1da49659eb9f04849072dded18edcf986e8af)               |
| Creditcoin settlement | [`0xadeaef…5fe7fb67`](https://creditcoin-testnet.blockscout.com/tx/0xadeaefe997d3c215e9bfcf661455906cb1ae120ef6988837ed0ede235fe7fb67) |
| Final state           | **✅ `SETTLED`**                                                                                                                        |

---

## ❌ Underpayment Rejection

**Required:** `2.0 USDC`
**Paid:** `1.0 USDC`

| Step                          | Transaction                                                                                                                            |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Source payment                | [`0x1004a0…85f5924`](https://sepolia.etherscan.io/tx/0x1004a0932639f777c90deb1a437dd8036277f0e9915c4a03deaac535806f5924)               |
| Creditcoin settlement attempt | [`0x6aa3ae…92396650`](https://creditcoin-testnet.blockscout.com/tx/0x6aa3ae0746fba7265668857bea0aa61be7677e3d9095a6c92115a6e392396650) |
| Final state                   | **❌ `REJECTED — UNDERPAID`**                                                                                                           |

This negative-path test is important.

Credo does not simply prove that a transaction exists.

It proves whether the transaction satisfies the **business obligation**.

---

## On-Chain Verification

Each Creditcoin settlement receipt contains an event produced through the native:

```text
USC v2 Verifier Precompile
0x0FD2
```

That means verification happens **inside the Creditcoin execution environment**.

Not inside the Credo backend.

Canonical evidence is stored in:

```text
deployments/testnet.json
evidence/live-testnet.json
```

## Reuse the Evidence

Any lender, auditor, accounting system, or agent can consume a public receipt without an account. The included deterministic reference consumer checks settled invoice evidence, Attestcoin USC v2 provenance, transaction hashes, a positive atomic amount, and an independently balanced posted journal:

```bash
pnpm eligibility:check https://credo.coresolution.digital/api/public/evidence/<publicToken>
# → { "decision": "ELIGIBLE_FOR_FINANCING", ... }
```

This is a technical eligibility signal, not legal ownership, credit approval, or underwriting advice.

Deployment and rehearsal scripts reject missing or malformed evidence rather than generating synthetic proof data.

---

# Attestcoin × Creditcoin

Attestcoin is not an auxiliary integration in Credo.

It is part of the **settlement trust model**.

Without Attestcoin, Credo would need to trust:

* RPC responses,
* centralized indexers,
* backend observers,
* or external oracle infrastructure

to determine whether a source-chain payment happened.

Instead:

```text
Ethereum Payment
       ↓
Attestcoin Proof Generation
       ↓
Cryptographic Proof
       ↓
Creditcoin USC Verification
       ↓
Business Settlement
```

The result is a business payment system where a Creditcoin contract can reason about a payment originating from another blockchain.

---

# Architecture

```mermaid
flowchart LR

    W["Payer Wallet"]
    S["Ethereum Sepolia<br/>USDC / BatchPay"]
    P["Credo Web + Worker"]
    A["Attestcoin<br/>Proof Generation"]
    C["Creditcoin CC3<br/>ProofPaySettlement"]
    V[("USC v2<br/>Verifier 0x0FD2")]
    D[("PostgreSQL<br/>Read Model + Ledger")]
    U["Next.js Dashboard<br/>API + Receipts"]
    E["Browser Companion"]

    W -->|"signs payment"| S
    S -->|"source tx hash"| P
    P -->|"proof request"| A
    A -->|"Merkle + continuity proof"| P
    P -->|"settleInvoice / settlePayRun"| C
    C -->|"native verification"| V
    C -->|"settlement event"| D
    D -->|"reconciliation + accounting"| U
    E -->|"captures explorer tx"| P

    style C fill:#312e81,color:#fff
    style V fill:#166534,color:#fff
    style D fill:#0f172a,color:#fff
```

---

# Settlement Rules

A valid source transaction must satisfy the obligation exactly.

Credo verifies:

```text
✓ Source chain
✓ Transaction success
✓ Expected token
✓ Expected receiver
✓ Required amount
✓ Expiration
✓ Commitment
✓ Source transaction identity
✓ Replay protection
```

Examples rejected by the settlement layer:

```text
Wrong token       → REJECTED
Wrong recipient   → REJECTED
Underpayment      → REJECTED
Expired payment   → REJECTED
Failed receipt    → REJECTED
Proof replay      → REJECTED
```

---

# Product Architecture

Credo is intentionally separated into independent financial domains.

```text
                         ┌─────────────────┐
                         │      Credo      │
                         └────────┬────────┘
                                  │
             ┌────────────────────┼────────────────────┐
             │                    │                    │
       ┌─────▼─────┐       ┌─────▼─────┐       ┌─────▼─────┐
       │ Invoices  │       │  Payroll  │       │ Receipts  │
       └─────┬─────┘       └─────┬─────┘       └───────────┘
             │                    │
             └──────────┬─────────┘
                        │
                 ┌──────▼──────┐
                 │ Settlement  │
                 └──────┬──────┘
                        │
              ┌─────────▼─────────┐
              │ Attestcoin Proof  │
              └─────────┬─────────┘
                        │
               ┌────────▼────────┐
               │ Creditcoin USC │
               └────────┬────────┘
                        │
          ┌─────────────▼─────────────┐
          │ Reconciliation + Ledger  │
          └───────────────────────────┘
```

---

# Repository

```text
credo/
│
├── apps/
│   ├── web/               Next.js product, dashboard, API and receipts
│   ├── worker/            Proof jobs, settlement submission and indexing
│   └── extension/         Manifest V3 browser companion
│
├── packages/
│   ├── attestcoin/        Proof client, proof types and replay identity
│   ├── domain/            State machines, matching, money and ledger rules
│   ├── database/          Prisma, transactions, jobs and settlement application
│   └── ui/                Shared React components and status primitives
│
├── contracts/
│   ├── BatchPay           Atomic source-chain payroll
│   ├── ProofPaySettlement Creditcoin settlement authority
│   ├── decoders/          Attestcoin proof decoding
│   └── test/              Unit, fuzz and invariant tests
│
├── scripts/
│   ├── deploy
│   ├── seed
│   ├── live rehearsal
│   └── evidence capture
│
├── deployments/
├── evidence/
└── docs/
```

---

# Tech Stack

| Layer                        | Technology                                 |
| ---------------------------- | ------------------------------------------ |
| **Monorepo**                 | pnpm 11.22 · TypeScript 5.7 · Node.js 22   |
| **Frontend / API**           | Next.js 16.3 · React 19.2 · Tailwind CSS 4 |
| **Web3**                     | viem 2.55                                  |
| **Validation**               | Zod 3.25                                   |
| **Database**                 | PostgreSQL 16 · Prisma 6.19                |
| **Worker**                   | TypeScript · PostgreSQL job leases         |
| **Smart Contracts**          | Solidity 0.8.28                            |
| **Contract Tooling**         | Foundry                                    |
| **Browser Extension**        | Chrome Manifest V3                         |
| **Testing**                  | Vitest 3 · Playwright · Forge              |
| **Source Chain**             | Ethereum Sepolia                           |
| **Settlement Chain**         | Creditcoin CC3                             |
| **Cross-Chain Verification** | Attestcoin Protocol / USC v2               |

### Intentionally no Redis dependency

Credo's worker uses PostgreSQL-backed job leases, reducing infrastructure requirements while keeping settlement processing recoverable and idempotent.

---

# Quickstart

## Requirements

```text
Node.js 22
pnpm 11.22
PostgreSQL 16
Foundry
```

Clone and configure:

```bash
cp .env.example .env

pnpm install --frozen-lockfile

pnpm --filter @credo/database generate

pnpm --filter @credo/database exec prisma migrate deploy \
  --schema prisma/schema.prisma
```

Start the web application:

```bash
pnpm --filter @credo/web dev
```

Open:

```text
http://127.0.0.1:3000
```

Run the worker separately:

```bash
pnpm build

node apps/worker/dist/index.js
```

---

## Optional Local PostgreSQL via Docker

```bash
docker compose up -d postgres
```

A locally installed PostgreSQL 16 instance can be used instead.

---

# Browser Companion

**Install from the Chrome Web Store (recommended):**

[![Install Credo Companion from the Chrome Web Store](https://img.shields.io/chrome-web-store/v/bajfldoehhjbnhpjhnocegeffihfeglc?label=Chrome%20Web%20Store&logo=googlechrome&color=b8f56a)](https://chromewebstore.google.com/detail/bajfldoehhjbnhpjhnocegeffihfeglc)

> Direct link: https://chromewebstore.google.com/detail/bajfldoehhjbnhpjhnocegeffihfeglc

The companion captures supported explorer transactions and passes them directly into the Credo reconciliation workflow.

### Build from source (developers)

Build the Chrome Manifest V3 extension:

```bash
APP_BASE_URL=http://127.0.0.1:3000 \
pnpm --filter @credo/extension build
```

Then open:

```text
chrome://extensions
```

Enable **Developer Mode** → **Load unpacked** → select:

```text
apps/extension/dist
```

---

# Health

Web:

```http
GET /api/health
```

Worker:

```bash
node apps/worker/dist/health.js
```

Health endpoints never return application secrets.

---

# Verification

Credo contains multiple verification layers spanning application logic, database behavior, browser flows, and smart contracts.

```bash
pnpm test

pnpm typecheck

pnpm build

forge test --root contracts -vv
```

CI additionally verifies:

```text
✓ Workspace tests
✓ TypeScript
✓ Production Next.js build
✓ Solidity unit tests
✓ Solidity fuzz tests
✓ Solidity invariant tests
✓ Empty-database migrations
```

More than **150 automated tests** are currently green.

---

# Testnet Contracts

| Contract             | Network          | Address                                                                                                                                      |
| -------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `BatchPay`           | Ethereum Sepolia | [`0x5c042c3d0b69ab95d7427175117c75218c6efd6b`](https://sepolia.etherscan.io/address/0x5c042c3d0b69ab95d7427175117c75218c6efd6b)              |
| `ProofPaySettlement` | Creditcoin CC3   | [`0xff70c845295dbda896207a56e143c4677588b311`](https://creditcoin-testnet.blockscout.com/address/0xff70c845295dbda896207a56e143c4677588b311) |

---

# Testnet Deployment

Deploy the source-chain payroll contract:

```bash
pnpm deploy:source
```

Deploy Creditcoin settlement contracts and proof decoders:

```bash
pnpm deploy:creditcoin
```

Create demonstration business data:

```bash
pnpm seed:demo
```

Run real invoice, payroll, and negative-path settlement flows:

```bash
pnpm rehearse:live
```

---

# Production Container

The public source USDC token address is provided at build time.

Secrets remain runtime-only.

```bash
docker build \
  --build-arg SOURCE_USDC_ADDRESS=0x... \
  -f Dockerfile.web \
  -t credo-web:beta .
```

Run:

```bash
docker run \
  --env-file .env \
  -p 3000:3000 \
  credo-web:beta
```

---

# Security Model

Credo is designed around one rule:

> **Never require the user to trust Credo with their funds.**

## 🔐 Non-Custodial

Credo never stores:

```text
✗ Customer private keys
✗ Seed phrases
✗ Custodial balances
```

Every payment is signed from the payer's own wallet.

The only contract capable of transferring user-selected source-chain funds is the explicitly invoked `BatchPay` flow.

---

## ⛓ On-Chain Validation

The settlement contract validates:

* successful source receipt,
* token address,
* payment receiver,
* amount,
* expiry,
* commitment,
* source chain,
* transaction identity,
* replay protection.

Replay identity is derived from:

```solidity
keccak256(
    chainKey,
    blockHeight,
    transactionIndex
)
```

---

## 🔁 Idempotent Financial Operations

Every financial mutation carries an idempotency key.

Settlement event processing is replay-safe.

Ledger journals are committed only when the corresponding balanced journal can be written in the same database transaction.

---

## 👛 Wallet Authentication

Authentication uses signed challenges that are:

```text
✓ Origin-bound
✓ Purpose-bound
✓ Expiring
✓ Server-verifiable
```

Sessions support server-side revocation.

Authorization is capability-based:

```text
OWNER
OPERATOR
VIEWER
```

---

## 🔑 Secret Hygiene

Credo enforces:

```text
.env          → gitignored
.env.example  → variable names only

Health API    → never exposes secrets
Extension     → never stores backend secrets
Database      → never stores private keys
```

Chrome permissions are limited to:

```text
activeTab
contextMenus
sidePanel
storage
```

---

# Accounting Model

Credo's ledger is downstream from settlement.

That ordering is deliberate.

```text
Blockchain Payment
       ↓
Verified Settlement
       ↓
Settlement Event
       ↓
Accounting Journal
```

Not:

```text
Blockchain Payment
       ↓
Database assumes success
       ↓
Accounting entry
```

Every journal must balance:

```text
Σ Debit = Σ Credit
```

and is only created from finalized settlement state.

This creates a clear provenance chain from:

**business obligation → payment → proof → settlement → accounting record**

---

# What Makes Credo Different?

| Payment Infrastructure        |       Typical System |           Credo |
| ----------------------------- | -------------------: | --------------: |
| Send stablecoins              |                    ✅ |               ✅ |
| Invoice tracking              |                    ✅ |               ✅ |
| Payroll                       |                    ✅ |               ✅ |
| Reconciliation                |      ⚠️ Often manual | ✅ Deterministic |
| Accounting ledger             |                    ✅ |               ✅ |
| Source-chain proof            | ❌ / trusted provider |               ✅ |
| Cross-chain verification      |                    ❌ |    ✅ Attestcoin |
| Settlement enforced on-chain  |                    ❌ |               ✅ |
| Database independent evidence |                    ❌ |               ✅ |
| Public settlement receipts    |                 Rare |               ✅ |
| Non-custodial                 |               Varies |               ✅ |

Credo is not trying to create another wallet.

It is creating the **business operating layer around stablecoin settlement**.

---

# The Long-Term Vision

Stablecoin payments are becoming infrastructure.

Businesses will increasingly pay:

```text
Employees
Contractors
Suppliers
Marketplaces
Treasuries
AP invoices
Cross-border vendors
```

directly on-chain.

As that happens, the bottleneck shifts from:

> **How do we send stablecoins?**

to:

> **How do we operate a company whose payments happen on-chain?**

Credo's long-term goal is to become the verifiable settlement layer connecting:

```text
Invoices
Payroll
Treasury
Reconciliation
Accounting
Compliance Evidence
```

to verifiable blockchain settlement.

---

# Roadmap

### Phase 0 — Settlement Primitive

```text
✓ Cross-chain payment proof
✓ Creditcoin settlement contract
✓ Invoice settlement
✓ Payroll settlement
✓ Negative-path verification
```

### Phase 1 — Business Operations

```text
✓ Reconciliation engine
✓ Double-entry ledger
✓ Public receipts
✓ Browser companion
```

### Phase 2 — Production Readiness

```text
○ Additional stablecoins
○ Additional source networks
○ Production proof infrastructure
○ Monitoring and operational tooling
○ External security review
```

### Phase 3 — Finance Integrations

```text
○ Accounting integrations
○ ERP integrations
○ Treasury workflows
○ Approval policies
○ Reporting and export APIs
```

### Phase 4 — Settlement Network

```text
○ Multi-chain business obligations
○ Programmable settlement policies
○ Cross-border supplier payments
○ Verifiable accounts payable
○ Autonomous financial operations
```

---

# Documentation

| Document                                                                           | Purpose                                               |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------- |
| [`docs/product-status.md`](docs/product-status.md)                                 | Current implementation, deployments and known risks   |
| [`docs/pitch-deck.md`](docs/pitch-deck.md)                                         | 12-slide product and business narrative               |
| [`docs/roadmap.md`](docs/roadmap.md)                                               | Phase 0–4 roadmap with measurable exit criteria       |
| [`docs/runbook.md`](docs/runbook.md)                                               | Operator runbook: health, deploy, backup, incidents    |
| [`docs/architecture.md`](docs/architecture.md)                                     | Architecture, system behavior and recovery            |
| [`docs/attestcoin-integration.md`](docs/attestcoin-integration.md)                 | Attestcoin proof lifecycle and replay identity        |
| [`docs/threat-model.md`](docs/threat-model.md)                                     | Security assumptions, attack surfaces and mitigations |
| [`docs/api.md`](docs/api.md)                                                       | API and contract reference                            |
| [`docs/whitepaper.md`](docs/whitepaper.md)                                           | Technical paper: architecture, settlement, security, evidence  |
| [`docs/market-validation.md`](docs/market-validation.md)                           | Market landscape, competitors and business model      |
| [`docs/win-pattern-review.md`](docs/win-pattern-review.md)                         | 20-hackathon winner-pattern review and repositioning  |
| [`docs/qa-report-2026-08-21.md`](docs/qa-report-2026-08-21.md)                     | Adversarial QA and on-chain ground truth              |
| [`docs/submission/demo-script.md`](docs/submission/demo-script.md)                 | Hackathon demonstration sequence                      |
| [`docs/submission/demo-runbook-id.md`](docs/submission/demo-runbook-id.md)         | Bahasa Indonesia demo runbook: preparation, steps, fallback |

---

# Built for BUIDL CTC 2026

<div align="center">

### BUIDL CTC 2026 Fall

**BUIDL For The Real World**

**RWA Track**

Powered by

### Attestcoin Protocol × Creditcoin

</div>

Credo demonstrates how Attestcoin can enable a Creditcoin application to make financial decisions based on **cryptographically verified activity from another blockchain**.

The integration is not decorative.

It directly determines whether a business obligation becomes:

```text
SETTLED
```

or:

```text
REJECTED
```

---

<div align="center">

# Credo

### Stablecoins move money.

### Credo proves which business receivable the money settled.

<br />

**Non-Custodial · Cross-Chain · Verifiable · Accounting-Ready**

<br />

Built for **BUIDL CTC 2026 Fall — RWA Track**

</div>
