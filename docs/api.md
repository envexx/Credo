# API

All organization routes require the `proofpay_session` wallet session cookie. Financial POST requests require `Idempotency-Key`. JSON errors use an HTTP status and `{ "error": "message" }`.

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
