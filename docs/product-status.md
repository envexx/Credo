# ProofPay Product Status

Last updated: 21 August 2026  
Release: `0.2.0-beta.1`  
Stage: Public testnet Beta

## Executive summary

ProofPay is a working non-custodial stablecoin payment operations product, not a production financial service yet. Invoice settlement, atomic payroll, reconciliation, ledger, reports, public receipts, and the browser companion are implemented. Three real testnet paths have been rehearsed: invoice settled, payroll settled, and underpayment rejected.

The next milestone is a production candidate with reliable infrastructure, security review, operational controls, and design partners. Mainnet use must remain blocked until the release gates in the roadmap are met.

## What exists today

| Area | Status | Evidence |
|---|---|---|
| Invoice workflow | Complete on testnet | Draft, publish, wallet payment, proof, settlement, receipt |
| Payroll workflow | Complete on testnet | Multi-recipient `BatchPay`, proof, atomic settlement |
| Reconciliation and ledger | Complete locally | Finalized events create balanced accounting records |
| Reports | Complete locally | Summary, ledger, and CSV routes |
| Wallet authentication | Beta complete | Challenge, signature verification, server-side session revocation |
| Browser companion | Beta complete | Reads explorer transactions and hands payment evidence to the authenticated web app |
| Smart contracts | Deployed on testnet | `BatchPay` on Sepolia and `ProofPaySettlement` on Creditcoin CC3 |
| Live evidence | Complete | Real invoice, payroll, and underpayment transaction hashes in `evidence/live-testnet.json` |
| Automated verification | Complete locally | 148 tests, typecheck, production build, and dependency audit passed |
| CI | Configured | Application and Foundry jobs exist; remote green run still needs to be recorded |
| Deployment packaging | Partial | Web and worker Dockerfiles exist; registry interruption prevented final web-image validation |
| Runtime health | Staging database ready | Managed PostgreSQL has all 21 migrations; health reports worker heartbeat and stalled jobs |
| Security baseline | Complete in app | Origin enforcement, auth rate limit, security headers, session revocation, dependency audit, secret scan, and Dependabot |
| Security audit | Not started | Internal threat model exists; no independent contract/application audit |
| Production operations | In progress | Restart-safe leases, worker heartbeat, backlog detection, and optional health `503` exist; hosted alert delivery, backup drill, and incident runbook remain |
| Customer validation | Not started | No documented design partner, production pilot, or willingness-to-pay evidence |
| Compliance | Not started | Non-custodial scope is defined; jurisdiction, KYB/KYC, privacy, and legal review remain open |

## Verified public deployments

- Ethereum Sepolia `BatchPay`: [`0x5c042c3d0b69ab95d7427175117c75218c6efd6b`](https://sepolia.etherscan.io/address/0x5c042c3d0b69ab95d7427175117c75218c6efd6b)
- Creditcoin CC3 `ProofPaySettlement`: [`0xff70c845295dbda896207a56e143c4677588b311`](https://creditcoin-testnet.blockscout.com/address/0xff70c845295dbda896207a56e143c4677588b311)
- Canonical deployment record: `deployments/testnet.json`
- Canonical workflow evidence: `evidence/live-testnet.json`

## Current product boundary

ProofPay creates and registers payment obligations, lets the payer sign payments from their own wallet, verifies source-chain execution through Attestcoin, finalizes settlement on Creditcoin, and generates operational accounting evidence. ProofPay does not custody funds, store user private keys, provide fiat rails, perform lending, or make autonomous financial decisions.

## Known risks

1. Owner, registrar, and relayer keys are operational trust points and are not yet protected by production multisig or managed key storage.
2. Contracts and application code have not received an independent security audit.
3. The current browser companion is an unpacked Beta, not a reviewed store release.
4. Production recovery, backup, alerting, and RPC-failover behavior have not been exercised in a hosted environment.
5. Product-market fit and pricing are hypotheses until real organizations complete pilots.
6. Legal and compliance obligations depend on the first operating jurisdiction and customer segment.

## Immediate release decision

- Hackathon demonstration: **Go**
- Public testnet Beta: **Go with monitoring**
- Customer pilot using testnet funds: **Go after staging is healthy**
- Mainnet or real payroll: **No-go until security, operations, and legal gates pass**

## Next decision gate

ProofPay becomes a Production Candidate only when all Phase 1 and Phase 2 roadmap exit criteria are complete, three design partners have run testnet workflows, and no critical security issue remains open.
