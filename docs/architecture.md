# Architecture

1. The web app creates an invoice or pay run and registers its immutable obligation on Creditcoin.
2. The user sends USDC on Sepolia, directly or through `BatchPay`; ProofPay never holds funds.
3. A PostgreSQL-leased worker requests an Attestcoin proof, submits it to `ProofPaySettlement`, and resumes submitted jobs after restarts until the finalized settlement event is applied.
4. The Creditcoin contract validates source chain, receipt success, token, receiver, amount, expiry, commitment, and replay identity.
5. Finalized contract events update reconciliation, public receipts, and a balanced double-entry ledger.

Components are a Next.js web/API app, Manifest V3 companion, TypeScript worker, PostgreSQL, Attestcoin boundary package, and two non-upgradeable Solidity contracts. Creditcoin events—not API responses—are settlement authority.

Submitted verification jobs are the recovery cursor for known obligations; expired PostgreSQL leases are reclaimed after worker restarts, while settlement events remain authoritative and idempotent after the configured Creditcoin confirmations. A persistent worker heartbeat and stale-backlog query drive health degradation and optional production `503` responses. A chain-wide discovery cursor is deferred until ProofPay indexes obligations created outside its own API.
