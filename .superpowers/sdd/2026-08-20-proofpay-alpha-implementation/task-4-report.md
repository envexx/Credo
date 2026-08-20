# Task 4 report

## Task 4A

- Added the dependency-free `@proofpay/domain` package using the existing pnpm, TypeScript, and Vitest conventions from `@proofpay/attestcoin`.
- `nonNegativeAtomic` keeps money as non-negative `bigint`; invoice and pay-run transitions are explicit and terminal states cannot reopen.
- `reconcileTransfer` case-normalizes token and receiver addresses, prioritizes `WRONG_TOKEN` over `WRONG_RECEIVER`, returns negative underpayment differences, and preserves expected settlement plus explicit excess for exact and overpayments.
- `balancedJournal` requires two or more positive lines, requires exact debit/credit equality, and returns frozen copied lines suitable for persistence.
- TDD evidence: before implementation, `pnpm --filter @proofpay/domain test` failed with five expected missing-module errors for the new source modules. After the minimal implementation, the focused package suite passed 15/15 tests.
- Verification: `pnpm --filter @proofpay/domain typecheck`; `pnpm --filter @proofpay/domain build`; `pnpm test` (19/19 across domain and attestcoin); `pnpm typecheck`; and `git diff --check` all passed.
- Self-review: verified each Task 4A requirement against the implementation and tests. The change exports only shared domain functions/types, uses no ORM, framework, database, UI, or auth code, and adds no dependencies or speculative abstractions. The only lockfile update is the required `packages/domain` importer. Root `cache/` and `out/` remain untouched and uncommitted.

### Task 4A review fixes

- TDD RED/GREEN: the new unsafe-cast float/NaN money regression initially failed, then passed after the runtime `typeof amount === "bigint"` guard; the existing negative-bigint regression remains green.
- TDD RED/GREEN: the malformed-side journal regression initially balanced incorrectly, then passed after explicit `debit`/`credit` validation with the deterministic error `Journal side must be debit or credit`.
- Verification after fixes: `pnpm --filter @proofpay/domain test` passed 17/17; `pnpm test` passed 21/21 across domain and attestcoin; domain/workspace typecheck, domain/workspace build, and `git diff --check` passed. Root `cache/` and `out/` remain untracked and excluded from the focused commit.
