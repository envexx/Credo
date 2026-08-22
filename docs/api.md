# API

All organization routes require the `credo_session` wallet session cookie. Financial POST requests require `Idempotency-Key`. JSON errors use an HTTP status and `{ "error": "message" }`.

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/challenge` | Issue sign-in or receiver-change challenge |
| POST | `/api/auth/verify` | Verify signature and create session |
| POST | `/api/auth/logout` | Revoke current session and expire its cookie |
| GET | `/api/organizations/current` | Current organization |
| PUT | `/api/organizations/current/wallet` | Owner-audited receiver change |
| GET/POST | `/api/invoices` | List/create invoices |
| GET | `/api/invoices/:id` | Invoice, verification, receipt |
| POST | `/api/invoices/:id/publish` | Register invoice |
| POST | `/api/invoices/:id/submit-payment` | Queue source transaction proof |
| GET/POST | `/api/payruns` | List/create pay runs |
| POST | `/api/payruns/:id/approve` | Register pay run |
| POST | `/api/payruns/:id/submit-payment` | Queue payroll proof |
| GET | `/api/reconciliation` | Exceptions and matches |
| GET | `/api/reports?from=&to=&format=` | Summary, ledger, or CSV |
| GET | `/api/health` | Non-secret service health |

Public receipt pages are read-only at `/receipts/:publicToken` and omit organization/client private fields.

## Public evidence API (no auth, machine-readable)

`GET /api/public/evidence/:publicToken` — read-only JSON for any consumer (lender, AI agent, auditor, accounting system). No session cookie required. Returns `200` with `Cache-Control: public` and `Access-Control-Allow-Origin: *` when the token resolves to a finalized settlement, `404` otherwise.

| Field | Type | Meaning |
|---|---|---|
| `schemaVersion` | string | `"1.0"` |
| `publicToken` | string | Account-free public receipt identifier |
| `obligationKind` | string | `INVOICE` or `PAYROLL` |
| `status` | string | `SETTLED` |
| `token` | string | Stablecoin contract address |
| `amountAtomic` | string | Settlement amount in atomic units (e.g. 5_000_000 = 5.0 USDC) |
| `sourceChainKey` | string | Source chain id (e.g. `11155111` = Sepolia) |
| `sourceTxHash` | string | Source-chain transaction |
| `creditcoinTxHash` | string | Creditcoin settlement transaction |
| `finalizedAt` | datetime | Settlement finality time |
| `verification.mechanism` | string | `attestcoin-usc-v2` |
| `verification.nativeVerifier` | string | Creditcoin native verifier precompile (`0x0FD2`) |
| `ledger.posted` | boolean | A double-entry journal was posted |
| `ledger.balanced` | boolean | Σ Debit = Σ Credit |
| `ledger.lines[]` | array | Journal lines with `accountType`, `side`, `amountAtomic` (account names/ids are never exposed) |
| `links.*` | string | Explorer and receipt page URLs |

Example consumer call:

```bash
curl https://credo.coresolution.digital/api/public/evidence/<publicToken>
```

```json
{
  "schemaVersion": "1.0",
  "publicToken": "…",
  "obligationKind": "INVOICE",
  "status": "SETTLED",
  "amountAtomic": "5000000",
  "verification": { "mechanism": "attestcoin-usc-v2", "nativeVerifier": "0x0FD2" },
  "ledger": { "posted": true, "balanced": true, "debitTotalAtomic": "5000000", "creditTotalAtomic": "5000000" }
}
```
