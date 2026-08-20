# ProofPay Alpha

Non-custodial payment operations for invoices and payroll. Payments happen on Ethereum Sepolia; Attestcoin proofs are verified by `ProofPaySettlement` on Creditcoin; PostgreSQL stores the operational read model and balanced ledger.

## Local run

Requirements: Node 22, pnpm 11.22, PostgreSQL 16, and Foundry for contracts.

```sh
cp .env.example .env
docker compose up -d postgres
pnpm install --frozen-lockfile
pnpm --filter @proofpay/database generate
pnpm --filter @proofpay/database exec prisma migrate deploy --schema prisma/schema.prisma
pnpm --filter @proofpay/web dev
```

Run the worker separately after filling the worker variables:

```sh
pnpm build
node apps/worker/dist/index.js
```

Build the extension for the same web origin, then load `apps/extension/dist` as an unpacked extension:

```sh
APP_BASE_URL=http://127.0.0.1:3000 pnpm --filter @proofpay/extension build
```

Health checks: `GET /api/health` and `node apps/worker/dist/health.js`. Neither returns secrets.

## Verify

```sh
pnpm --filter @proofpay/attestcoin test
pnpm --filter @proofpay/domain test
pnpm --filter @proofpay/database test
pnpm --filter @proofpay/web test
pnpm --filter @proofpay/worker test
pnpm --filter @proofpay/extension test
pnpm typecheck
pnpm build
forge test --root contracts -vv
```

Database suites run serially because they share one test database.

## Testnet release

Fill the variables documented in `.env.example`, then run:

```sh
pnpm deploy:source
pnpm deploy:creditcoin
pnpm seed:demo
pnpm rehearse:live
```

Deployment scripts call `forge create`; rehearsal uses `viem` to fetch real receipts. Files under `deployments/` and `evidence/` remain `not-run` until valid addresses, funded deployers, and mined transaction hashes are supplied. No script invents evidence.

See [architecture](docs/architecture.md), [Attestcoin integration](docs/attestcoin-integration.md), [threat model](docs/threat-model.md), [API](docs/api.md), and [demo script](docs/submission/demo-script.md).
