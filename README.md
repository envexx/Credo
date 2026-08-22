# Credo

**The settlement operating system for stablecoin business payments.**

Invoice, payroll, reconciliation, and accounting evidence — connected by **verifiable cross-chain settlement**.

![Status](https://img.shields.io/badge/status-public%20testnet%20beta-0ea5e9)
![Hackathon](https://img.shields.io/badge/BUIDL%20CTC%202026%20Fall-RWA%20Track-312e81)
![Protocol](https://img.shields.io/badge/Attestcoin%20on%20Creditcoin-4ade80)
![Version](https://img.shields.io/badge/release-0.2.0--beta.1-64748b)
![Tests](https://img.shields.io/badge/tests-150%2B%20green-22c55e)

> **Non-custodial.** Credo never holds customer funds or private keys. Every payment is signed
> from the payer's own wallet; every settlement is finalized by an on-chain event — never by an API response.

---

## Why Credo

Businesses can send stablecoins in seconds — but running payments is still fragmented:

- A transaction hash does not explain **which invoice or payroll obligation** was paid.
- Finance teams **manually match** wallets, amounts, recipients, and accounting records.
- Screenshots and database flags are **weak evidence** for auditors and counterparties.

Credo binds a business obligation to its **token, receiver, amount, expiry, and source transaction**,
then finalizes settlement on-chain through Attestcoin on Creditcoin. The transaction **is** the proof.

| Capability | What it means |
|---|---|
| 🧾 **Invoice settlement** | Publish immutable obligation → client pays USDC from any wallet → auto-settle |
| 👥 **Atomic payroll** | One `BatchPay` transaction pays N contractors → all-or-nothing settlement |
| 🔁 **Auto-reconciliation** | Payments matched to obligations by deterministic rules; mismatches become explicit exceptions |
| 📒 **Double-entry ledger** | Balanced journals posted only from finalized on-chain events |
| 🧾 **Public receipts** | Shareable, account-free proof of settlement |
| 🧩 **Browser companion** | Manifest V3 extension captures explorer transactions into the workflow |

---

## Live evidence on testnet

Verified end-to-end on **Ethereum Sepolia → Attestcoin → Creditcoin CC3** (2026-08-21, via RPC).

| Workflow | Sepolia source tx | Creditcoin settlement tx | Result |
|---|---|---|---|
| Invoice (5.0 USDC) | [`0x232c00…cf11c`](https://sepolia.etherscan.io/tx/0x232c0029c9fe8c9d6abece160c0ae024dc3290a9c47ff84dac4e37bbba4cf11c) | [`0x88cb6e…4cd59f`](https://creditcoin-testnet.blockscout.com/tx/0x88cb6e21169f1b80f043f66fbeff36c13ccdd2f95aaf34243295e7a08b4cd59f) | ✅ `SETTLED` |
| Payroll (1.0 + 2.0 USDC, atomic) | [`0xab7d15…986e8af`](https://sepolia.etherscan.io/tx/0xab7d15355d60880211b572ff6cf1da49659eb9f04849072dded18edcf986e8af) | [`0xadeaef…5fe7fb67`](https://creditcoin-testnet.blockscout.com/tx/0xadeaefe997d3c215e9bfcf661455906cb1ae120ef6988837ed0ede235fe7fb67) | ✅ `SETTLED` |
| Underpayment (1.0 vs 2.0 USDC) | [`0x1004a0…85f5924`](https://sepolia.etherscan.io/tx/0x1004a0932639f777c90deb1a437dd8036277f0e9915c4a03deaac535806f5924) | [`0x6aa3ae…92396650`](https://creditcoin-testnet.blockscout.com/tx/0x6aa3ae0746fba7265668857bea0aa61be7677e3d9095a6c92115a6e392396650) | ❌ `REJECTED` (`UNDERPAID`) |

- Each Creditcoin settlement receipt contains an event from the **native USC v2 verifier precompile `0x0FD2`** — verification happens on-chain, not in a backend.
- Canonical records: [`deployments/testnet.json`](deployments/testnet.json) · [`evidence/live-testnet.json`](evidence/live-testnet.json)
- No script invents evidence; deployment and rehearsal scripts reject missing or malformed input.

---

## Architecture

```mermaid
flowchart LR
    W[Payer wallet] -->|"signs USDC transfer"| S[Ethereum Sepolia<br/>BatchPay / USDC]
    S -->|"tx hash"| P[Credo web + worker]
    P -->|"proof request"| A[Attestcoin<br/>proof generation API]
    A -->|"Merkle + continuity proof"| P
    P -->|"settleInvoice / settlePayRun"| C[Creditcoin CC3<br/>ProofPaySettlement]
    C -->|"native verify via 0x0FD2"| V[(USC v2<br/>verifier)]
    C -->|"settlement event"| D[PostgreSQL<br/>read model + double-entry ledger]
    D -->|"reconciliation / receipts / reports"| U[Next.js dashboard + API]
    E[Browser companion] -->|"captures tx"| P
    style C fill:#312e81,color:#fff
    style D fill:#0f172a,color:#fff
```

**Settlement authority:** the Creditcoin contract event — not an API response — finalizes an obligation.
Wrong token, wrong receiver, underpayment, expired commitment, failed receipt, and replay are all rejected on-chain.

---

## Repository layout

```text
apps/web/          Next.js marketing site, dashboard, API routes, public receipts
apps/worker/       Proof jobs, Creditcoin submission, event indexing, health
apps/extension/    Manifest V3 side-panel companion
packages/attestcoin/  Proof API client, proof types, replay identity
packages/domain/      State machines, matching, money, ledger rules
packages/database/    Prisma schema, client, transactions, job leases, settlement application
packages/ui/          Shared React primitives and status presentation
contracts/        BatchPay (Sepolia) · ProofPaySettlement (CC3) · decoders · fuzz/invariant tests
scripts/          Deploy, seed, live rehearsal, and evidence capture
docs/             Architecture, threat model, API, market validation, QA, submission
```

## Tech stack

| Layer | Choice |
|---|---|
| Monorepo | pnpm 11.22 · TypeScript 5.7 · Node 22 |
| Web/API | Next.js 16.3 · React 19.2 · Tailwind CSS 4 · viem 2.55 · Zod 3.25 |
| Data | PostgreSQL 16 · Prisma 6.19 |
| Worker | TypeScript · PostgreSQL job leases (no Redis) |
| Contracts | Solidity 0.8.28 · Foundry (unit, fuzz, invariant) |
| Extension | Chrome Manifest V3 |
| Tests | Vitest 3 · Playwright · Forge |

---

## Quickstart

**Requirements:** Node 22 · pnpm 11.22 · PostgreSQL 16 · Foundry

```sh
cp .env.example .env                 # fill worker + chain variables
docker compose up -d postgres        # or use a local PostgreSQL 16
pnpm install --frozen-lockfile
pnpm --filter @credo/database generate
pnpm --filter @credo/database exec prisma migrate deploy --schema prisma/schema.prisma
pnpm --filter @credo/web dev      # http://127.0.0.1:3000
```

Run the worker in a second terminal:

```sh
pnpm build
node apps/worker/dist/index.js
```

Load the browser companion (unpacked) for the same origin:

```sh
APP_BASE_URL=http://127.0.0.1:3000 pnpm --filter @credo/extension build
# Chrome → chrome://extensions → Load unpacked → apps/extension/dist
```

Health checks (no secrets returned): `GET /api/health` · `node apps/worker/dist/health.js`

Production web image — public token address at build time, secrets only at runtime:

```sh
docker build --build-arg SOURCE_USDC_ADDRESS=0x... -f Dockerfile.web -t credo-web:beta .
docker run --env-file .env -p 3000:3000 credo-web:beta
```

---

## Verify

```sh
pnpm test            # full workspace, serial (shared test database)
pnpm typecheck
pnpm build           # Next.js build is the real TS gate
forge test --root contracts -vv
```

CI runs all of the above — plus migrations from an empty database — on every push and pull request.

---

## Deploy to testnet

| Contract | Network | Address |
|---|---|---|
| `BatchPay` | Ethereum Sepolia | [`0x5c042c3d0b69ab95d7427175117c75218c6efd6b`](https://sepolia.etherscan.io/address/0x5c042c3d0b69ab95d7427175117c75218c6efd6b) |
| `ProofPaySettlement` | Creditcoin CC3 | [`0xff70c845295dbda896207a56e143c4677588b311`](https://creditcoin-testnet.blockscout.com/address/0xff70c845295dbda896207a56e143c4677588b311) |

```sh
pnpm deploy:source       # forge create BatchPay on Sepolia
pnpm deploy:creditcoin   # deploy decoders + ProofPaySettlement on CC3
pnpm seed:demo           # demo organization, invoice, pay run
pnpm rehearse:live       # real invoice, payroll, and negative-path rehearsal
```

---

## Security model

- **Non-custodial:** no component holds or transfers customer funds except the user-invoked `BatchPay`; no private keys in PostgreSQL; extension scoped to `activeTab`, `contextMenus`, `sidePanel`, `storage`.
- **On-chain validation:** receipt success, token, receiver, amount, expiry, commitment, source chain, and replay identity (`keccak256(chainKey, blockHeight, transactionIndex)`).
- **Idempotent everywhere:** every financial mutation carries an idempotency key; event application is replay-safe; journals balance inside one database transaction.
- **Wallet auth:** origin-bound, purpose-bound signed challenges; server-side session revocation; capability-based authorization (owner / operator / viewer).
- **Secret hygiene:** `.env` gitignored, `.env.example` names only; health endpoints and extension storage never expose secrets.

---

## Documentation

| Doc | Purpose |
|---|---|
| [Product status](docs/product-status.md) | What exists, verified deployments, known risks |
| [Pitch deck](docs/pitch-deck.md) | 12-slide narrative (hypotheses labeled) |
| [Roadmap](docs/roadmap.md) | Phase 0–4 with objective exit criteria |
| [Architecture](docs/architecture.md) | System behavior and recovery model |
| [Attestcoin integration](docs/attestcoin-integration.md) | Proof flow and replay identity |
| [Threat model](docs/threat-model.md) | Security assumptions and mitigations |
| [API](docs/api.md) | Route and contract reference |
| [Market validation](docs/market-validation.md) | Competitors, gap, business model |
| [QA report](docs/qa-report-2026-08-21.md) | Adversarial verification, on-chain ground truth |
| [Demo script](docs/submission/demo-script.md) · [Voice-over (EN)](docs/submission/voiceover-script-en.md) | 3-minute shot-list demo flow |

---

**Credo** · Built for **BUIDL CTC 2026 Fall — BUIDL For The Real World** · RWA Track · Attestcoin Protocol on Creditcoin
