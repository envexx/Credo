# Task 3 report

## Task 3A

- Replaced the guessed receipt decoder with a minimal ProofPay wrapper around official @gluwa/usc-contracts@0.1.2 EvmV1Decoder; the installed tarball SHA-1 was verified as 480ba30d2eb6f2b96f884ee6f20963c677b94d64.
- Pinned the npm dependency and added the Foundry remapping. The verifier interface now retains only the official-example functions Task 3B will use: verifyAndEmit and calculateTxIndex.
- Added deterministic generic proof and official type-2 receipt helpers, plus a fake verifier configurable for true, false, or revert results.
- TDD evidence: the focused decoder test initially failed to compile because requireSuccessfulTransfer was absent; after implementation, it passed all 8 cases.
- Verification: forge fmt --check; forge test --match-contract EvmReceiptDecoderTest -vv (8/8); forge test -vv (17/17); and git diff --check all passed.
- Deployment note: the official decoder exposes public library functions. Task 3B deployment must deploy and link EvmV1Decoder as shown in the official examples.
