# Architecture

1. The web app creates an invoice or pay run and registers its immutable obligation on Creditcoin.
2. The user sends USDC on Sepolia, directly or through `BatchPay`; ProofPay never holds funds.
3. A PostgreSQL-leased worker requests an Attestcoin proof and submits it to `ProofPaySettlement`.
4. The Creditcoin contract validates source chain, receipt success, token, receiver, amount, expiry, commitment, and replay identity.
5. Finalized contract events update reconciliation, public receipts, and a balanced double-entry ledger.

Components are a Next.js web/API app, Manifest V3 companion, TypeScript worker, PostgreSQL, Attestcoin boundary package, and two non-upgradeable Solidity contracts. Creditcoin events—not API responses—are settlement authority.

The current schema does not persist an indexer block cursor, so web health returns `lastIndexedCreditcoinBlock: null`; it still reports database reachability and the last successful proof submission.
