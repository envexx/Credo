# Credo — Video Demo Shot-list

## Canonical 90-second RWA sequence

1. **Problem (10s):** a stablecoin transfer proves money moved, not which real-world receivable it settled.
2. **Register (15s):** publish an invoice receivable with exact token, receiver, amount, expiry, and commitment on Creditcoin.
3. **Pay (10s):** the payer signs USDC from their own wallet on Sepolia; Credo never holds funds.
4. **Prove and settle (25s):** show Attestcoin proof progress, USC v2 `0x0FD2`, and the finalized `SETTLED` event.
5. **Reuse (20s):** show the balanced journal and run `pnpm eligibility:check <public-evidence-url>` until it returns `ELIGIBLE_FOR_FINANCING`.
6. **Reject (10s):** show the canonical underpayment evidence and deterministic `UNDERPAID` rejection.

Payroll, reports, and the browser companion follow only if time remains. They are reference applications, not the primary path.

**Target duration:** ~2:55 (11 balanced segments, 10–20s each, one hero shot)
**Format:** SHOT / VO / TEXT columns — not prose narration.
**Language:** English (VO + on-screen TEXT, UI is English).
**Demo moment (30–90s):** Segment 5 is *the* moment — one payment → proof → on-chain settlement → automatic ledger posting, live. Everything else (segments 6–10) is the same primitive in different shapes. If time runs short, keep 1–5 intact and compress 6–10.

## Wallet cast

- **Wallet A** — company treasury (login, approval, payer)
- **Wallet B** — invoice recipient = payroll recipient #1
- **Wallet C** — payroll recipient #2

```text
Invoice: A → B      Payroll: A → B + C (single BatchPay tx)
```

---

## Segment 1 — HERO / HOOK · 20s (hero shot)

| SHOT | VO | TEXT |
|---|---|---|
| Landing hero, then one invoice receivable moving from OPEN to proof progress. | A stablecoin transfer proves money moved. It does not prove which real-world receivable was settled. Credo registers that obligation, proves its payment through Attestcoin, and finalizes reusable evidence on Creditcoin. | **Credo** — *The verifiable settlement layer for business receivables* |

## Segment 2 — PROBLEM · 15s

| SHOT | VO | TEXT |
|---|---|---|
| Split screen: a tx hash in the explorer vs. a finance team matching payments in a spreadsheet. | A successful transaction doesn't tell you which invoice got paid. Finance teams match hashes, receivers, and amounts — manually, one by one. | A tx hash ≠ payment meaning |

## Segment 3 — LOGIN · 15s

| SHOT | VO | TEXT |
|---|---|---|
| Launch app → Connect wallet (A) → signature prompt → enter workspace. | Wallet A is the company treasury. Login is just a signature — no gas, no funds moved. | Wallet auth · no gas · no custody |

## Segment 4 — INVOICE: CREATE + PUBLISH · 20s

| SHOT | VO | TEXT |
|---|---|---|
| Invoices → New invoice → select USDC → receiver B → amount → expiry → Create draft → Publish on Creditcoin. | We create an invoice for Wallet B: USDC, amount, expiry. Still a draft — no transaction yet. The moment we publish, this obligation becomes immutable on Creditcoin. | Draft → **Publish on Creditcoin** → immutable obligation |

## Segment 5 — INVOICE: PAY + VERIFY · 20s (DEMO MOMENT · core)

| SHOT | VO | TEXT |
|---|---|---|
| Invoice detail status OPEN → Pay with wallet → confirm with A → proof timeline: captured → proof requested → submitted → finalized → status SETTLED → journal posts. | Wallet A pays USDC straight to Wallet B. The hash goes to the worker, Attestcoin proves the transaction, and ProofPaySettlement validates it on Creditcoin. The invoice turns settled — and the accounting journal posts automatically. One payment, one proof, one on-chain settlement, one balanced ledger entry — nothing trusted to us. | Pay with wallet → **proof timeline** → SETTLED → journal posted |

## Segment 6 — ATOMIC PAYROLL · 20s

| SHOT | VO | TEXT |
|---|---|---|
| Payroll → New pay run → receivers B & C + amounts → Create draft → Approve → Pay atomic batch → confirm BatchPay (A) → status CONFIRMED. | Payroll is atomic too: one BatchPay transaction for Wallet B and Wallet C. One transaction, two recipients, one result — all succeed together, or none do. | 1 tx · 2 recipients · **atomic** |

## Segment 7 — RECEIPT + LEDGER · 15s

| SHOT | VO | TEXT |
|---|---|---|
| Open public receipt → show source + settlement txs → switch to Ledger (balanced journal entries). | Every settlement issues a public receipt — anyone can verify it without seeing internal company data. The ledger is double-entry and always balanced. | Public receipt · balanced ledger |

## Segment 8 — RECONCILIATION · 15s

| SHOT | VO | TEXT |
|---|---|---|
| Reconciliation page: matched obligations + exception row → Reports → CSV export. | Reconciliation matches obligations against on-chain settlement. Anything that doesn't match becomes an exception for an operator — never silently treated as done. | Exceptions, not silent |

## Segment 9 — EXTENSION · 10s

| SHOT | VO | TEXT |
|---|---|---|
| Open a Sepolia tx in the explorer → click Credo Companion → capture page opens with the tx context. | Paid outside the dashboard? The Companion reads the transaction from the explorer and brings it to the capture page. | Companion captures tx |

## Segment 10 — NEGATIVE PATH · 10s

| SHOT | VO | TEXT |
|---|---|---|
| Reconciliation exception `UNDERPAID` + evidence tx link (revert on Creditcoin). | Paid less than the obligation? Rejected. The underpayment becomes a reconciliation exception for an operator to review. | UNDERPAID → REJECTED |

## Segment 11 — CLOSING · 15s

| SHOT | VO | TEXT |
|---|---|---|
| Back to landing / overview + contract evidence (explorer). Slow zoom out. | From payment intent to audit-ready evidence — without ever touching user funds. One primitive that lenders, auditors, and AI finance agents can build on. Credo: payment operations you can prove, built on Creditcoin. | **Credo** — *payment operations you can prove* · *built on Creditcoin* |

---

## Recording checklist

- Run web + worker + database; confirm `/api/health` = database `ok`, worker `healthy`.
- Use Sepolia + Creditcoin CC3; **never call it mainnet**.
- Cut out finality waiting time; never replace real transactions with fabricated hashes.
- Blur irrelevant balances/addresses; do NOT blur public proof hashes.
- Never show `.env`, private keys, seed phrases, or terminals containing secrets.
- Extension: don't re-submit an already-matched tx — use a fresh obligation for the demo.

## Backup testnet evidence (from `evidence/live-testnet.json`)

| Path | Sepolia source | Creditcoin settlement |
|---|---|---|
| Invoice settled | `0x232c00…cf11c` | `0x88cb6e…4cd59f` |
| Payroll settled | `0xab7d15…e8af` | `0xadeaef…fb67` |
| Underpayment rejected | `0x1004a0…f5924` | `0x6aa3ae…6650` |

## Pronunciation (for the recording)

- Credo: /ˈpruːf peɪ/ · Attestcoin: /əˈtest kɔɪn/ · Creditcoin: /ˈkredɪt kɔɪn/
- USDC: say the letters "U-S-D-C" · Non-custodial: /ˌnɒn kʌsˈtoʊ.di.əl/
