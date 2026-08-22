# MARKET VALIDATION — Credo

**Date:** 2026-08-21
**Method:** hackathon-market-validation (6-question check). Evidence = URL + access date.

## Exists already? — PARTIALLY YES (FACT)

Competitor liveness check 2026-08-21 (HTTP status):

| Site | Status | Note |
|---|---|---|
| https://app.request.finance | 200 | Live — direct competitor |
| https://request.finance | 403 | Bot-blocked, site live |
| https://www.coinshift.xyz | 200 | Live |
| https://sablier.com | 200 | Live |
| https://zebec.io | 200 | Live |
| https://www.deel.com | 200 | Live |
| https://parcel.money | 000 | Dead/unreachable — INFERENCE: market consolidated |

## Competitors

| Competitor | What they solve | Status |
|---|---|---|
| Request Finance | Crypto invoicing + payroll + accounting, multi-chain, Chrome ext | Live |
| Coinshift | DAO treasury ops + payroll | Live |
| Sablier / Superfluid | Streaming money transfers | Live |
| Zebec | Payroll / streaming on Solana | Live |
| Deel / Remote | Global payroll incl. crypto payout | Live, large |

## What's missing / the gap

Competitors solve **payment execution + UX**. The **evidence/audit layer is weak everywhere**: reconciliation is manual, proof = screenshots/explorer, no canonical on-chain settlement authority binding obligation → payment → accounting.

Gap statement (INFERENCE): *Businesses do not only need payment execution; they need verifiable payment meaning.* Credo binds an obligation to token, receiver, amount, expiry, and source transaction; finalized on-chain events authorize reconciliation and ledger posting.

## Why use ours (differentiator, INFERENCE)

- The transaction IS the proof: canonical obligation on Creditcoin, settlement event authoritative, journals posted only from finalized on-chain events.
- Audit-grade trail without trusting Credo (non-custodial + public evidence).
- Wedge: settlement evidence / audit ops for stablecoin business payments — not a general accounting suite.

## Gap classification

**REAL GAP but narrow wedge.** Core workflow (invoice/payroll) is incremental vs Request Finance; genuinely different layer = verifiable settlement evidence + operational accounting data model.

## Business model (FACT — docs/pitch-deck.md slide 8)

- SaaS subscription by operational complexity; no custody, no % of funds.
- Tiers Free → Team → Growth → Enterprise; prices unset until willingness-to-pay interviews.
- Target: crypto-native agencies/DAOs/treasuries with 20–200 stablecoin payments/month, manual reconciliation.
- Primary success metric: % obligations reconciled without manual intervention.
- GTM: 3–5 design partners → testnet pilot → paid Team plan → guarded mainnet after security+legal gates.

## Risks

| Risk | Severity | Note |
|---|---|---|
| No customer validation (0 design partners) | P0 business | GTM claims are hypotheses |
| Pricing / willingness-to-pay untested | P1 | Pitch marks as Hypothesis |
| No independent security audit; mainnet gated | P1 | Correct discipline, delays revenue |
| Request Finance live competitor | P1 | Low initial switching cost |
| Attestcoin/Creditcoin dependency | P2 | Great hackathon alignment; production depends on CC mainnet reliability |
| No fiat/KYC (by design) | P2 | Limits short-term TAM |

## Verdict

**GO for hackathon** (RWA alignment strong, working product, real evidence). Business position: strong infrastructure wedge, weak go-to-market evidence. Next: design-partner interviews + pilot (roadmap Phase 2), not new features.

## Win-pattern review (2026-08-22)

Applied the 20-hackathon winner-pattern analysis (`docs/win-pattern-review.md`):

- **Sponsor dependency test — PASS:** remove Attestcoin and the core product breaks (no proof, no native verification, no on-chain settlement). Attestcoin is architectural, not decorative.
- **Archetype:** Credo holds a *primitive* (obligation → proof → on-chain settlement → evidence) but only surfaced it as internal features. Repositioned as **Archetype A — verifiable settlement evidence layer** that lending protocols, AI financial agents, auditors, and accounting systems can consume.
- **Mainnet rail:** USC/Attestcoin readability is live on Creditcoin mainnet since 18 Jun 2026 (verified 2026-08-22). Gate to mainnet is product readiness, not sponsor infrastructure.
- **Hackathon Win Score: 81/100** — passes the 80 threshold; weak factors (problem clarity 6/10, UX/aha moment 6/10) are exactly the areas corrected by the repositioning.
