# Task 3 report

## Task 3A

- Replaced the guessed receipt decoder with a minimal ProofPay wrapper around official @gluwa/usc-contracts@0.1.2 EvmV1Decoder; the installed tarball SHA-1 was verified as 480ba30d2eb6f2b96f884ee6f20963c677b94d64.
- Pinned the npm dependency and added the Foundry remapping. The verifier interface now retains only the official-example functions Task 3B will use: verifyAndEmit and calculateTxIndex.
- Added deterministic generic proof and official type-2 receipt helpers, plus a fake verifier configurable for true, false, or revert results.
- TDD evidence: the focused decoder test initially failed to compile because requireSuccessfulTransfer was absent; after implementation, it passed all 8 cases.
- Verification: forge fmt --check; forge test --match-contract EvmReceiptDecoderTest -vv (8/8); forge test -vv (17/17); and git diff --check all passed.
- Deployment note: the official decoder exposes public library functions. Task 3B deployment must deploy and link EvmV1Decoder as shown in the official examples.
- Review fix: added validated `requireSuccessfulTransfers` returning every matching `Transfer` in official decoder log order, while retaining `requireSuccessfulTransfer` as a singular first-item wrapper.
- Review-fix TDD evidence: the new two-log test first failed to compile because `requireSuccessfulTransfers` was absent; after implementation it passed with both transfers fully decoded in order, while malformed, failed, absent, unsupported, and singular behavior remained green.
- Review-fix verification: `forge fmt --check`; `forge test --match-contract EvmReceiptDecoderTest -vv` (9/9); `forge test -vv` (18/18); and `git diff --check` all passed.

## Task 3B

- Added the non-upgradeable invoice settlement authority with immutable owner, verifier, expected source chain key, and single allowed token; the owner can rotate one registrar and pause or unpause settlement only.
- Registration is registrar-only and rejects zero invoice terms, unsupported tokens, non-future expiries, and duplicate IDs. Invoice and replay views remain public while paused.
- Permissionless settlement requires an open, unexpired invoice, the exact source chain key, a true verifier result, an unused replay identity derived from `chainKey`, `height`, and `calculateTxIndex(merkleProof)`, a successful official receipt, and matching token/receiver/amount semantics. Underpayments revert; overpayments finalize the expected amount and emit the excess.
- Replay use and invoice settlement are written before the single authoritative `SettlementFinalized` event. Verifier `false` maps to `InvalidProof`; verifier reverts intentionally bubble and are covered by an explicit test.
- TDD evidence: the first invoice test failed to compile because `ProofPaySettlement.sol` was absent; constructor, registration/control, and settlement behaviors were then added in red-green slices. The final focused invoice suite passes 23/23 tests, and the full Foundry suite passes 41/41 tests.
- Verification: `forge fmt --check`; `forge test --match-contract ProofPaySettlementInvoiceTest -vv` (23/23); `forge test -vv` (41/41); and `git diff --check` passed.
- Deployment/linking note: production must pass the native verifier `0x0000000000000000000000000000000000000FD2` to the constructor. `forge inspect ProofPaySettlement libraries` confirms that `@gluwa/usc-contracts` `EvmV1Decoder` is dynamically linked, so deployment must deploy/link that official library before deploying `ProofPaySettlement`.
- Payroll registration and settlement remain intentionally unimplemented for Task 3C.
- Review fix: `settleInvoice` now consumes all validated transfers and selects one later transfer matching the invoice token and receiver with amount at least the required amount; it uses that transfer for settlement and excess, without aggregation. If no qualifying transfer exists, the first validated transfer remains the deterministic source of `WrongToken`, `WrongReceiver`, or `Underpaid` precedence, preserving prior mismatch behavior.
- Review-fix TDD evidence: the unrelated-first-transfer regression initially failed with `WrongToken`; after the minimal scan it passed, and the focused invoice suite passed 24/24 including the existing semantic mismatch tests.
- Review-fix verification: `forge fmt --check`; `forge test --match-contract ProofPaySettlementInvoiceTest -vv` (24/24); `forge test -vv` (42/42); and `git diff --check` all passed.
