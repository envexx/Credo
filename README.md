# ProofPay Beta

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

Build the production web image with the public Sepolia token address, then provide the remaining variables only at runtime:

```sh
docker build --build-arg SOURCE_USDC_ADDRESS=0x... -f Dockerfile.web -t proofpay-web:beta .
docker run --env-file .env -p 3000:3000 proofpay-web:beta
```

CI runs application tests, type checks, production builds, and Foundry contract tests on every push and pull request.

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

Deployed contracts:

- Ethereum Sepolia `BatchPay`: [`0x5c042c3d0b69ab95d7427175117c75218c6efd6b`](https://sepolia.etherscan.io/address/0x5c042c3d0b69ab95d7427175117c75218c6efd6b)
- Creditcoin CC3 `ProofPaySettlement`: [`0xff70c845295dbda896207a56e143c4677588b311`](https://creditcoin-testnet.blockscout.com/address/0xff70c845295dbda896207a56e143c4677588b311)

Fill the variables documented in `.env.example`, then run:

```sh
pnpm deploy:source
pnpm deploy:creditcoin
pnpm seed:demo
pnpm rehearse:live
```

Deployment scripts call `forge create`; rehearsal uses `viem` to fetch real receipts. Live workflow evidence remains `not-run` until mined invoice, payroll, and negative-path transaction hashes are supplied. No script invents evidence.

See [product status](docs/product-status.md), [pitch deck](docs/pitch-deck.md), [roadmap](docs/roadmap.md), [architecture](docs/architecture.md), [Attestcoin integration](docs/attestcoin-integration.md), [threat model](docs/threat-model.md), [API](docs/api.md), and [demo script](docs/submission/demo-script.md).
