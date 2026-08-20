# Attestcoin integration

The worker calls `PROOF_API_BASE_URL` with `SOURCE_CHAIN_KEY` and a Sepolia transaction hash. The response is schema-validated and contains the encoded receipt transaction, Merkle proof, continuity proof, block height, and transaction index identity.

`ProofPaySettlement` invokes Creditcoin's native verifier, derives `keccak256(chainKey, height, transactionIndex)`, rejects replay, decodes successful ERC-20 `Transfer` logs, and checks obligation semantics. Invoice overpayment is recorded as excess; payroll requires the exact committed ordered transfers.

Trust boundaries: the Attestcoin API supplies proof material but cannot finalize settlement; Creditcoin verification and contract checks decide. ProofPay's database is a read model and can be rebuilt from authoritative events.
