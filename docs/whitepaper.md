# Credo — Technical Paper

**Version:** 0.2.0-beta.1 · **Date:** August 2026
**Network:** Ethereum Sepolia → Creditcoin CC3 (public testnets)
**Protocol:** Attestcoin Protocol on Creditcoin (USC v2)

---

## Abstract

Credo is a non-custodial verifiable settlement layer for stablecoin business payments.
It turns a source-chain stablecoin transaction into **cryptographically verifiable business evidence**:
an invoice or payroll obligation is registered on Creditcoin, the payment is proven through
Attestcoin, and settlement is finalized on-chain — after which reconciliation, a balanced
double-entry ledger, and public receipts are derived from the finalized event.

**The core claim:** a business obligation is settled **only** when a Creditcoin contract event says so.
The database does not decide whether something was paid; the settlement contract does.

---

## 1. Problem

Stablecoins solved the *movement* of money. They did not solve the *operation* of payments.

A business sending USDC globally still faces:

- A transaction hash that does not explain **which invoice or payroll obligation** was paid.
- Manual reconciliation across wallets, amounts, recipients, spreadsheets, and accounting systems.
- Audit evidence built from screenshots and internal database flags.
- Cross-chain verification that relies on RPC providers, indexers, or trusted backend observers.

The result is that a payment is "final" in the bank sense only if you trust the company's database.

## 2. Solution

Credo exposes **one primitive** — *verifiable settlement evidence* — not a feature suite:

```text
Business Obligation → Payment Intent → Stablecoin Transaction → Cross-Chain Proof
        → On-Chain Settlement → Evidence (reconciliation · ledger · receipts)
```

Every obligation is bound to its **token, receiver, expected amount, expiry, commitment,
source chain, and source transaction**. Attestcoin proves the source payment; the
`ProofPaySettlement` contract on Creditcoin verifies and finalizes it; PostgreSQL stores the
operational read model and the balanced ledger.

The primitive is designed to be **consumed by other systems**, not only by Credo's own
console: lending protocols can treat a finalized settlement as repayment evidence, AI
financial agents can read verified payment history, auditors can verify public receipts, and
accounting systems can import the balanced journals. This is the same shape as other
ecosystem primitives — one capability that many applications build on.

**Consumability is operational, not just conceptual.** Every finalized settlement exposes a
public, machine-readable endpoint `GET /api/public/evidence/:publicToken` — no auth, no
session, CORS-open, cache-safe. It returns the settlement facts, the verification mechanism
(`attestcoin-usc-v2` / native verifier `0x0FD2`), the balanced-journal proof
(`ledger.balanced`, Σ Debit = Σ Credit), and explorer links. A consumer can therefore
programmatically confirm *what was settled, how it was verified, and that the books balance*
without trusting Credo's database or UI.

## 3. Architecture

```mermaid
flowchart LR
    W[Payer Wallet] -->|"signs payment"| S[Ethereum Sepolia · USDC / BatchPay]
    S -->|"source tx hash"| P[Credo Web + Worker]
    P -->|"proof request"| A[Attestcoin · proof generation]
    A -->|"Merkle + continuity proof"| P
    P -->|"settleInvoice / settlePayRun"| C[Creditcoin CC3 · ProofPaySettlement]
    C -->|"native verification"| V[(USC v2 Verifier 0x0FD2)]
    C -->|"settlement event"| D[(PostgreSQL · read model + ledger)]
    D -->|"reconciliation + accounting"| U[Next.js Dashboard · API · Receipts]
```

Components: Next.js web/API, Manifest V3 companion, TypeScript worker with PostgreSQL job
leases, four focused packages, and two non-upgradeable Solidity contracts.

## 4. Settlement Verification

1. A payer executes a USDC transfer (directly or through `BatchPay`) on Sepolia.
2. Credo requests an **Attestcoin proof** — a Merkle inclusion proof plus continuity proof
   for the source-chain transaction.
3. The proof is submitted to `ProofPaySettlement` on Creditcoin.
4. The contract invokes the **native USC v2 verifier precompile (`0x0FD2`)** — verification
   executes inside the Creditcoin execution environment, not in a backend.
5. The contract validates:
   - source chain, transaction success, expected token, expected receiver, required amount,
     expiration, commitment, source transaction identity, and **replay protection**
     (`keccak256(chainKey, blockHeight, transactionIndex)`).
6. On success, a settlement event is emitted; on failure (wrong token, wrong recipient,
   underpayment, expiry, failed receipt, replay), the transaction is rejected.

Settlement authority is the **on-chain event**, not an API response, webhook, or database flag.

## 5. Product Workflows

The workflows below are **consequences of the same primitive** — each one is a different way
to reach the same end state: an obligation finalized as verifiable evidence on Creditcoin.

| Workflow | Flow |
|---|---|
| **Invoice settlement** | Create → publish immutable obligation → client pays USDC from any wallet → proof → on-chain settlement → status `SETTLED` |
| **Atomic payroll** | Create pay run → owner approves → one `BatchPay` transaction → proof → contract verifies every committed transfer → all-or-nothing settlement |
| **Reconciliation** | Deterministic matching of obligations against finalized events; mismatches become explicit exceptions (`UNDERPAID`, `OVERPAID`, `WRONG_TOKEN`, `WRONG_RECEIVER`, …) |
| **Accounting evidence** | Finalized events post balanced double-entry journals (`Σ Debit = Σ Credit`) and public, account-free settlement receipts |

## 6. Security Model

- **Non-custodial:** Credo never stores customer private keys, seed phrases, or balances.
  The only contract able to move user-selected funds is the explicitly invoked `BatchPay`.
- **On-chain validation** of every obligation and proof (Section 4).
- **Idempotent financial operations:** idempotency keys on every mutation; replay-safe event
  processing; journals committed atomically with settlement.
- **Wallet authentication:** origin-bound, purpose-bound, expiring signed challenges;
  server-side session revocation; capability-based authorization (owner / operator / viewer).
- **Secret hygiene:** `.env` gitignored; health endpoints never expose secrets; the extension
  requests only `activeTab`, `contextMenus`, `sidePanel`, and `storage`.

## 7. Accounting Model

Ledger entries are **downstream from settlement**:

```text
Blockchain Payment → Verified Settlement → Settlement Event → Accounting Journal
```

Never: *payment → database assumes success → accounting entry*. This gives a clear provenance
chain: business obligation → payment → proof → settlement → accounting record.

## 8. Testnet Evidence

Public, independently inspectable (verified 2026-08-21):

| Path | Sepolia source | Creditcoin settlement | Result |
|---|---|---|---|
| Invoice (5.0 USDC) | `0x232c00…cf11c` | `0x88cb6e…4cd59f` | ✅ `SETTLED` |
| Atomic payroll (1.0 + 2.0 USDC) | `0xab7d15…e8af` | `0xadeaef…fb67` | ✅ `SETTLED` |
| Underpayment (1.0 vs 2.0 USDC) | `0x1004a0…f5924` | `0x6aa3ae…6650` | ❌ `REJECTED` |

Each Creditcoin receipt contains an event produced by the native verifier `0x0FD2`.
Deployment and rehearsal scripts reject missing or malformed evidence — no synthetic proof data.

## 9. Roadmap

| Phase | Status | Scope |
|---|---|---|
| 0 — Settlement primitive | ✅ | Cross-chain proof, settlement contract, invoice/payroll/negative-path |
| 1 — Business operations | ✅ | Reconciliation engine, double-entry ledger, public receipts, browser companion |
| 2 — Production readiness | ○ | Additional stablecoins/networks, production proof infra, monitoring, security review |
| 3 — Finance integrations | ○ | Accounting/ERP integrations, treasury workflows, approval policies, export APIs |
| 4 — Settlement network | ○ | Multi-chain obligations, programmable policies, cross-border AP, autonomous operations |

## 10. Disclaimer

Credo is a **public testnet Beta** (release `0.2.0-beta.1`). It is not a production financial
service; mainnet use remains gated by security, operations, and legal readiness. This paper is
technical documentation, not financial advice.
