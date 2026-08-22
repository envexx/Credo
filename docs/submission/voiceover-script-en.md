# Credo — Video demo voice-over (English)

**Target duration:** ~2:45–3:00 (sync with the `demo-script.md` shot-list).
**Tone:** confident, warm, unhurried.
**Format:** narration per segment (record audio separately; do not read bracketed directions).

## 00:00–00:20 — Hero

[Start calm, lift energy on the second sentence]

Sending stablecoins is fast. But running business payments… is still messy.

Invoices in one place. Approvals in another. Payroll done by hand. And when the transaction is done, finance teams still have to match hashes, receivers, amounts, and reports — one by one.

This is Credo: the verifiable settlement layer for Web3 business payments.

## 00:20–00:35 — Problem

A successful transaction doesn't tell you which invoice got paid.

Finance teams match hashes, receivers, and amounts manually — one by one. Credo replaces guesswork with proof.

## 00:35–00:50 — Login

We start with Wallet A — the company treasury.

Login is just a signed authentication message. No gas, no funds moved — the signature only proves that I control the wallet registered to this workspace.

## 00:50–01:10 — Invoice: create + publish

We create an invoice for Wallet B: pick USDC, set the receiver, the amount, and the expiry.

At this stage the invoice is still a draft. No transaction, no gas fees.

When I press "Publish on Creditcoin", the obligation becomes immutable: token, receiver, amount, and expiry are registered on Creditcoin.

## 01:10–01:30 — Invoice: pay + verify (DEMO MOMENT)

[Pick up the pace slightly when the wallet appears — this is the moment]

The invoice is now open for payment. Wallet A signs the transaction, and USDC moves straight to Wallet B.

But a successful transaction isn't enough. Attestcoin proves the source transaction, then ProofPaySettlement validates it on Creditcoin. The timeline shows it live: payment captured, proof requested, submitted, settlement finalized — and the journal posts automatically.

One payment. One proof. One on-chain settlement. One balanced ledger entry. Nothing trusted to us.

## 01:30–01:45 — Receipt + ledger

After finality, Credo issues a public receipt that anyone can check without seeing internal company data.

The settlement event posts a balanced ledger entry. Not a screenshot. Not a simulated hash. Everything opens in the public explorer.

## 01:45–02:05 — Atomic payroll

Now payroll with the same treasury: Wallet B and Wallet C.

After organizational approval, Wallet A executes a single transaction through BatchPay.

[Emphasize]

One transaction. Two recipients. One atomic result — all succeed together, or the whole batch fails.

## 02:05–02:20 — Reconciliation

Once invoice and payroll are done, the operations team doesn't hunt for transactions manually.

Reconciliation matches obligations against on-chain settlement. Anything that doesn't match becomes an exception for an operator — never silently treated as done. Period reports export to CSV.

## 02:20–02:30 — Extension

Paid outside the dashboard? The Credo Companion reads the transaction context from the explorer and brings it to the capture page. No private keys, no custody.

## 02:30–02:40 — Negative path

A serious payment system doesn't only show the happy path.

Paid less than the obligation? Rejected. The underpayment becomes a reconciliation exception for an operator to review. Wrong details, duplicate proofs, or unmatched payments can never silently pass as done.

## 02:40–02:55 — Closing

[Slow and firm]

From payment intent… to audit-ready evidence.

Credo is one verifiable settlement primitive: USDC payments, Attestcoin verification, Creditcoin settlement, reconciliation, and accounting — connected without taking control of user funds. Any application that needs proven payment history — a lender, an auditor, an AI finance agent — can build on the same evidence.

[Pause]

Credo. Payment operations you can prove. Built on Creditcoin.
