# Credo Roadmap

Proposed planning window: 22 August 2026–31 March 2027. Dates are targets; exit criteria, not calendar dates, control promotion to the next release.

## Product objective

Move Credo from a verified public testnet Beta to a secure, observable, and commercially validated non-custodial payment operations product.

## Sponsor mainnet status (FACT, verified 2026-08-22)

The sponsor's mainnet rail is already live: USC/Attestcoin readability has run on **Creditcoin mainnet since 18 June 2026** (mainnet Attestors produce proofs for Ethereum mainnet transactions; verification is mathematical, no trusted intermediary). This means Credo's gate to mainnet is **product readiness** — audit, operations, legal, and a guarded pilot — not waiting on the sponsor's infrastructure. Each phase below therefore treats mainnet as an engineering + governance milestone, not a dependency on external roadmap.

## Product principles

1. Reliability before feature breadth.
2. Evidence before marketing claims.
3. No custody and no private-key storage.
4. Mainnet remains gated by security, operations, and legal readiness.
5. Add features only when repeated customer evidence justifies them.

## Phase 0 — Public testnet Beta

Status: **Complete**  
Completed: 21 August 2026

Delivered:

- Invoice, atomic payroll, reconciliation, ledger, reports, and public receipts.
- Wallet authentication and wallet-signed USDC payments.
- Browser companion transaction handoff.
- Sepolia and Creditcoin CC3 contracts.
- Three real testnet workflow outcomes.
- Automated application tests, typecheck, build, and CI definition.

## Phase 1 — Stabilized staging

Target: 22 August–4 September 2026  
Owner: Engineering

Status: **In progress** — managed PostgreSQL, migration deployment, heartbeat/backlog health, restart-safe leases, security headers, auth throttling, session revocation, CI security scans, public hosting (Vercel + VPS worker + VPS PostgreSQL), health watchdog, and operator runbook are complete. Automated DB backups, restore drill, hosted failure exercises, and a remote green CI run remain.

Work:

- Restore healthy PostgreSQL runtime and validate the web/worker Docker images.
- Deploy web, worker, and managed PostgreSQL to a public staging environment.
- Connect the existing health `503`, worker heartbeat, and stalled-job metrics to hosted uptime/error alert delivery.
- Add automated database backups and complete one restore drill.
- Exercise worker restart, duplicate delivery, delayed confirmations, and RPC outage recovery.
- Record a remote green CI run and clean-checkout deployment.
- Publish an operator runbook and incident contacts.

Exit criteria:

- `/api/health` and worker health remain green for seven consecutive days.
- A fresh deployment and database restore succeed from documented commands.
- All critical workflows pass in staging after forced worker and RPC interruptions.
- No secret appears in source, logs, health responses, or extension storage.

## Phase 2 — Design-partner pilot

Target: 5 September–2 October 2026  
Owner: Product and Engineering

Work:

- Recruit three to five organizations that already use stablecoin invoices or payroll.
- Add organization roles: Owner, Approver, Accountant, and Viewer.
- Add address book, beneficiary confirmation, and approval audit trail.
- Deliver the accounting export required by at least two pilots.
- Instrument activation, settlement completion, reconciliation automation, failures, and time-to-finality.
- Run structured willingness-to-pay interviews.

Exit criteria:

- At least three organizations complete an end-to-end testnet workflow using their own operational scenario.
- At least 90% of pilot obligations reconcile without manual database intervention.
- Every failure has a visible state and documented recovery path.
- At least two organizations confirm a paid-pilot price or sign a letter of intent.

## Phase 3 — Production Candidate

Target: 3 October–13 November 2026  
Owner: Security and Engineering

Work:

- Complete independent smart-contract and application security reviews.
- Resolve every critical and high-severity finding.
- Move owner controls to multisig and relayer secrets to managed key storage.
- Add rate limits, session revocation, security headers, dependency scanning, and secret scanning.
- Define source and Creditcoin RPC failover.
- Complete privacy, terms, data-retention, and jurisdiction-specific legal review.
- Prepare rollback, pause, incident response, and customer communication procedures.

Exit criteria:

- Zero unresolved critical or high-severity security findings.
- Multisig, key rotation, emergency pause, backup, and restore are exercised.
- Legal counsel confirms the permitted non-custodial operating scope for the launch jurisdiction.
- Thirty-day staging reliability reaches at least 99.5%, excluding announced testnet outages.

## Phase 4 — Guarded mainnet pilot

Target: 14 November–18 December 2026  
Owner: Product, Operations, and Security

Work:

- Deploy versioned contracts after final verification.
- Onboard a maximum of three approved pilot organizations.
- Apply transaction and organization limits.
- Require human approval and multisig for sensitive operational changes.
- Operate daily reconciliation review and weekly incident review.
- Charge the first paid pilot subscription; do not charge a custody or transfer fee.

Exit criteria:

- At least 100 real obligations settle with no loss, duplication, or incorrect ledger posting.
- Settlement success reaches at least 99%, excluding payer rejection and chain-wide outages.
- Median manual reconciliation time is reduced by at least 50% against each pilot's baseline.
- At least two pilots convert to recurring paid use.

## Phase 5 — Commercial Beta

Target: January–March 2027  
Owner: Product and Growth

Candidate work, only after customer evidence:

- Self-serve Team billing.
- Stable API and signed webhooks.
- Multi-organization controls and configurable approval policies.
- Accounting integrations selected from repeated pilot demand.
- Extension store release after permission and privacy review.
- SLA and support operations.

Exit criteria:

- Five paying organizations and positive gross contribution after infrastructure costs.
- At least 70% four-week retained organization usage.
- Support, incident, and settlement service levels are measured and published internally.

## KPI scorecard

| KPI | Beta baseline | Production Candidate target | Commercial Beta target |
|---|---:|---:|---:|
| Active pilot organizations | 0 | 3 | 5 paying |
| Reconciled without manual intervention | Not measured | ≥90% | ≥95% |
| Settlement success | 3 rehearsed paths | ≥99% in staging | ≥99% excluding external outages |
| Critical/high security findings | Not audited | 0 open | 0 open |
| Staging availability | Not measured | ≥99.5% over 30 days | ≥99.9% target |
| Paying customers | 0 | 2 committed pilots | 5 organizations |

## Explicitly deferred

- Lending and borrower underwriting.
- Fiat custody or bank-account movement.
- Token issuance or speculative protocol token.
- Multi-chain expansion before one production route is reliable.
- AI accounting classification before deterministic rules and customer data justify it.

## Weekly operating cadence

- Monday: reliability, incidents, and security blockers.
- Wednesday: pilot workflow and customer evidence.
- Friday: KPI update and go/no-go review against phase exit criteria.

The roadmap changes only when evidence changes. New features do not override unresolved security, reliability, or customer-validation gates.
