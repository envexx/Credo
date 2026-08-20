# ProofPay Alpha Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and deploy a non-custodial payment-operations platform whose invoice, payroll, and reconciliation workflows settle real Sepolia USDC obligations through Attestcoin proofs on Creditcoin USC testnet.

**Architecture:** A pnpm monorepo contains one Next.js web/API app, one Manifest V3 extension, one PostgreSQL-backed worker, four focused shared packages, and Foundry contracts. Sepolia is the payment source, Attestcoin supplies Merkle and continuity proofs, `ProofPaySettlement` is the settlement authority, and PostgreSQL is the operational read model and double-entry ledger.

**Tech Stack:** pnpm 11.22.0, TypeScript 5.7+, Node.js 22, Next.js 16.3.1, React 19.2.8, Tailwind CSS 4, viem 2.55+, Zod 3.25+, Prisma 6.19/PostgreSQL, Vitest 3, Playwright 1.50+, Solidity 0.8.28, Foundry, Chrome Manifest V3.

**Spec:** `docs/superpowers/specs/2026-08-20-proofpay-product-design.md`

## Global Constraints

- Use Ponytail full: reuse before writing, native platform features before dependencies, and no speculative services or abstractions.
- Keep API route handlers inside `apps/web`; do not create a separate API service for Alpha.
- Use PostgreSQL job leases; do not add Redis or BullMQ.
- Use non-upgradeable, versioned contracts; do not add a proxy.
- Keep ProofPay non-custodial; no application component may hold or transfer customer funds except the user-invoked Sepolia `BatchPay` contract.
- The Creditcoin contract event is authoritative for settlement; an API response cannot finalize an obligation.
- Validate receipt success, token contract, receiver, amount, expiry, commitment, and replay identity onchain.
- Restrict the extension to `activeTab`, `contextMenus`, `sidePanel`, and `storage`.
- Do not implement fiat, off-ramp, lending, credit scoring, tax filing, KYC, a ProofPay token, or autonomous AI decisions.
- Every financial mutation uses an idempotency key; every journal balances inside one database transaction.
- All user-visible status uses text or icons in addition to color and supports keyboard operation and reduced motion.
- Never commit secrets, private keys, generated proofs containing credentials, or production customer data.

## Planned File Map

```text
apps/web/                         Next.js marketing, dashboard, API, receipts
apps/extension/                   Manifest V3 side-panel companion
apps/worker/                      proof jobs, Creditcoin submission, event indexing
packages/domain/                  state machines, matching, money, ledger rules
packages/database/                Prisma schema, client, transactions, job leases
packages/attestcoin/              proof API client, proof types, replay identity
packages/ui/                      shared React primitives and status presentation
contracts/src/BatchPay.sol        atomic Sepolia contractor batch payment
contracts/src/ProofPaySettlement.sol Creditcoin obligation and settlement authority
contracts/src/interfaces/         native verifier and ERC-20 interfaces
contracts/src/libraries/          EVM receipt and transfer decoding
contracts/test/                   unit, fuzz, invariant, and fake-verifier tests
scripts/                          seed, live rehearsal, and evidence capture
docs/                             architecture, threat model, API, demo, submission
```

---

### Task 1: Bootstrap the workspace and Attestcoin boundary

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `tsconfig.base.json`
- Create: `.gitignore`
- Create: `.env.example`
- Create: `packages/attestcoin/package.json`
- Create: `packages/attestcoin/tsconfig.json`
- Create: `packages/attestcoin/src/index.ts`
- Create: `packages/attestcoin/src/types.ts`
- Create: `packages/attestcoin/src/replay-key.ts`
- Create: `packages/attestcoin/src/client.ts`
- Test: `packages/attestcoin/test/replay-key.test.ts`
- Test: `packages/attestcoin/test/client.test.ts`

**Interfaces:**
- Consumes: Attestcoin proof API response and Creditcoin network configuration.
- Produces: `replayKey(input: ReplayIdentity): Hex`, `AttestcoinClient.getProof(request: ProofRequest): Promise<ProofBundle>`, and shared `ProofBundle` types.

- [ ] **Step 1: Write replay-key and proof-client tests**

```ts
import { describe, expect, it } from "vitest";
import { replayKey } from "../src/replay-key";

describe("replayKey", () => {
  it("is stable and changes with transaction identity", () => {
    const base = { chainKey: 1n, blockHeight: 100n, transactionIndex: 2n };
    expect(replayKey(base)).toBe(replayKey(base));
    expect(replayKey(base)).not.toBe(replayKey({ ...base, transactionIndex: 3n }));
  });
});
```

```ts
import { describe, expect, it, vi } from "vitest";
import { AttestcoinClient } from "../src/client";

it("rejects malformed proof responses", async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ proof: null })));
  const client = new AttestcoinClient("https://proof.invalid", fetcher);
  await expect(client.getProof({ chainKey: 1n, txHash: `0x${"11".repeat(32)}` }))
    .rejects.toThrow("Invalid Attestcoin proof response");
});
```

- [ ] **Step 2: Run tests and confirm the package is absent**

Run: `pnpm --filter @proofpay/attestcoin test`

Expected: FAIL because the workspace and package do not exist.

- [ ] **Step 3: Create the minimal workspace and typed Attestcoin client**

```ts
// packages/attestcoin/src/types.ts
import type { Hex } from "viem";

export type ReplayIdentity = {
  chainKey: bigint;
  blockHeight: bigint;
  transactionIndex: bigint;
};

export type ProofRequest = { chainKey: bigint; txHash: Hex };

export type ProofBundle = ReplayIdentity & {
  encodedTransaction: Hex;
  merkleRoot: Hex;
  siblings: readonly { hash: Hex; isLeft: boolean }[];
  lowerEndpointDigest: Hex;
  continuityRoots: readonly Hex[];
};
```

```ts
// packages/attestcoin/src/replay-key.ts
import { encodePacked, keccak256 } from "viem";
import type { ReplayIdentity } from "./types";

export const replayKey = ({ chainKey, blockHeight, transactionIndex }: ReplayIdentity) =>
  keccak256(encodePacked(["uint64", "uint64", "uint64"], [chainKey, blockHeight, transactionIndex]));
```

- [ ] **Step 4: Install dependencies and run workspace checks**

Run: `pnpm install && pnpm --filter @proofpay/attestcoin test && pnpm --filter @proofpay/attestcoin typecheck`

Expected: all Attestcoin package checks PASS.

- [ ] **Step 5: Commit the workspace foundation**

```bash
git add package.json pnpm-workspace.yaml tsconfig.base.json .gitignore .env.example packages/attestcoin
git commit -m "chore: bootstrap ProofPay workspace"
```

---

### Task 2: Implement atomic Sepolia batch payments

**Files:**
- Create: `contracts/foundry.toml`
- Create: `contracts/remappings.txt`
- Create: `contracts/src/interfaces/IERC20Minimal.sol`
- Create: `contracts/src/BatchPay.sol`
- Create: `contracts/test/BatchPay.t.sol`
- Create: `contracts/test/utils/MockERC20.sol`

**Interfaces:**
- Consumes: an ERC-20 token address, `bytes32 payRunId`, recipient array, and amount array.
- Produces: `pay(bytes32,address,address[],uint256[])` and `PayRunExecuted(bytes32,address,address,uint256,uint256)`.

- [ ] **Step 1: Write failing atomicity and event tests**

```solidity
function testPayTransfersEveryItemAndEmitsSummary() public {
    address[] memory recipients = new address[](2);
    recipients[0] = alice;
    recipients[1] = bob;
    uint256[] memory amounts = new uint256[](2);
    amounts[0] = 100e6;
    amounts[1] = 200e6;

    token.mint(address(this), 300e6);
    token.approve(address(batchPay), 300e6);
    batchPay.pay(PAY_RUN_ID, address(token), recipients, amounts);

    assertEq(token.balanceOf(alice), 100e6);
    assertEq(token.balanceOf(bob), 200e6);
}

function testPayRevertsEntireBatchWhenOneTransferFails() public {
    token.mint(address(this), 299e6);
    token.approve(address(batchPay), 299e6);
    vm.expectRevert();
    batchPay.pay(PAY_RUN_ID, address(token), recipients, amounts);
    assertEq(token.balanceOf(alice), 0);
}
```

- [ ] **Step 2: Install the single Foundry test dependency and verify the contract is missing**

Run: `cd contracts && forge install foundry-rs/forge-std --no-commit && forge test --match-contract BatchPayTest -vv`

Expected: compilation FAIL because `BatchPay.sol` does not exist.

- [ ] **Step 3: Implement the smallest atomic batch contract**

```solidity
function pay(
    bytes32 payRunId,
    address token,
    address[] calldata recipients,
    uint256[] calldata amounts
) external {
    if (recipients.length == 0 || recipients.length != amounts.length || recipients.length > 50) {
        revert InvalidBatch();
    }
    uint256 total;
    for (uint256 i; i < recipients.length; ++i) {
        if (recipients[i] == address(0) || amounts[i] == 0) revert InvalidItem();
        total += amounts[i];
        if (!IERC20Minimal(token).transferFrom(msg.sender, recipients[i], amounts[i])) revert TransferFailed();
    }
    emit PayRunExecuted(payRunId, msg.sender, token, recipients.length, total);
}
```

- [ ] **Step 4: Run contract tests**

Run: `cd contracts && forge test --match-contract BatchPayTest -vv`

Expected: PASS for success, malformed batch, zero item, over-50 item, and atomic failure cases.

- [ ] **Step 5: Commit the source-chain contract**

```bash
git add contracts
git commit -m "feat: add atomic stablecoin batch payments"
```

---

### Task 3: Implement Creditcoin obligation settlement

**Files:**
- Create: `contracts/src/interfaces/INativeQueryVerifier.sol`
- Create: `contracts/src/libraries/EvmReceiptDecoder.sol`
- Create: `contracts/src/ProofPaySettlement.sol`
- Create: `contracts/test/utils/FakeNativeVerifier.sol`
- Create: `contracts/test/utils/ProofHelpers.sol`
- Create: `contracts/test/ProofPaySettlementInvoice.t.sol`
- Create: `contracts/test/ProofPaySettlementPayroll.t.sol`
- Create: `contracts/test/ProofPaySettlementFuzz.t.sol`
- Create: `contracts/test/ProofPaySettlementInvariant.t.sol`

**Interfaces:**
- Consumes: registered invoice/pay-run commitments and a `ProofBundle` encoded for the native verifier.
- Produces: `registerInvoice`, `registerPayRun`, `settleInvoice`, `settlePayRun`, `SettlementFinalized`, and `replayUsed(bytes32)`.

- [ ] **Step 1: Write failing invoice semantic tests**

```solidity
function testSettleInvoiceRejectsWrongReceiver() public {
    settlement.registerInvoice(INVOICE_ID, TOKEN, receiver, 500e6, uint64(block.timestamp + 1 days));
    bytes memory receipt = proofWithTransfer(TOKEN, payer, attacker, 500e6, true);
    vm.expectRevert(ProofPaySettlement.WrongReceiver.selector);
    settlement.settleInvoice(INVOICE_ID, proofFor(receipt));
}

function testSettleInvoiceAcceptsOverpaymentAndEmitsExcess() public {
    settlement.registerInvoice(INVOICE_ID, TOKEN, receiver, 500e6, uint64(block.timestamp + 1 days));
    vm.expectEmit(true, true, true, true);
    emit SettlementFinalized(INVOICE_ID, replay, TOKEN, receiver, 500e6, 25e6);
    settlement.settleInvoice(INVOICE_ID, proofFor(proofWithTransfer(TOKEN, payer, receiver, 525e6, true)));
}
```

- [ ] **Step 2: Write failing payroll and replay tests**

```solidity
function testPayRunRequiresEveryCommittedTransfer() public {
    settlement.registerPayRun(PAY_RUN_ID, TOKEN, recipients, amounts, expiry);
    vm.expectRevert(ProofPaySettlement.IncompletePayRun.selector);
    settlement.settlePayRun(PAY_RUN_ID, proofFor(batchReceiptWithOnlyFirstTransfer()));
}

function invariantReplayNeverSettlesTwice() public view {
    assertLe(handler.successfulSettlementCountForReplay(handler.lastReplay()), 1);
}
```

- [ ] **Step 3: Run focused tests and confirm failure**

Run: `cd contracts && forge test --match-path 'test/ProofPaySettlement*.t.sol' -vv`

Expected: compilation FAIL because settlement contract and decoder are missing.

- [ ] **Step 4: Implement registration, proof verification, semantics, and replay**

```solidity
function settleInvoice(bytes32 obligationId, Proof calldata proof) external whenNotPaused {
    Invoice storage invoice = invoices[obligationId];
    if (invoice.status != Status.Open) revert InvalidState();
    if (block.timestamp > invoice.expiresAt) revert Expired();

    bytes32 replay = _verifyAndReplayKey(proof);
    if (replayUsed[replay]) revert DuplicateTransaction();
    Transfer memory transfer = EvmReceiptDecoder.requireSuccessfulTransfer(proof.encodedTransaction);
    if (transfer.token != invoice.token) revert WrongToken();
    if (transfer.to != invoice.receiver) revert WrongReceiver();
    if (transfer.amount < invoice.amount) revert Underpaid();

    replayUsed[replay] = true;
    invoice.status = Status.Settled;
    emit SettlementFinalized(
        obligationId, replay, transfer.token, transfer.to, invoice.amount, transfer.amount - invoice.amount
    );
}
```

- [ ] **Step 5: Run unit, fuzz, and invariant tests**

Run: `cd contracts && forge test -vv`

Expected: all tests PASS; fuzz includes wrong amount, receiver, token, expiry, malformed receipt, failed receipt, and replay.

- [ ] **Step 6: Commit the Creditcoin settlement authority**

```bash
git add contracts
git commit -m "feat: verify invoice and payroll settlements"
```

---

### Task 4: Build the domain model, database, job lease, and ledger

**Files:**
- Create: `packages/domain/package.json`
- Create: `packages/domain/src/money.ts`
- Create: `packages/domain/src/invoice.ts`
- Create: `packages/domain/src/payroll.ts`
- Create: `packages/domain/src/reconciliation.ts`
- Create: `packages/domain/src/ledger.ts`
- Create: `packages/domain/src/index.ts`
- Test: `packages/domain/test/invoice.test.ts`
- Test: `packages/domain/test/payroll.test.ts`
- Test: `packages/domain/test/reconciliation.test.ts`
- Test: `packages/domain/test/ledger.test.ts`
- Create: `packages/database/package.json`
- Create: `packages/database/prisma/schema.prisma`
- Create: `packages/database/src/client.ts`
- Create: `packages/database/src/jobs.ts`
- Create: `packages/database/src/settlements.ts`
- Test: `packages/database/test/jobs.test.ts`
- Test: `packages/database/test/settlements.test.ts`
- Create: `docker-compose.yml`

**Interfaces:**
- Consumes: obligation commands and finalized Creditcoin settlement events.
- Produces: `transitionInvoice`, `transitionPayRun`, `reconcileTransfer`, `balancedJournal`, `leaseNextJob`, and `applySettlementEvent`.

- [ ] **Step 1: Write state-machine and reconciliation tests**

```ts
it("does not settle an underpaid invoice", () => {
  const result = reconcileTransfer(invoiceExpectation({ amountAtomic: 500_000_000n }), {
    token: USDC,
    receiver: RECEIVER,
    amountAtomic: 499_999_999n,
  });
  expect(result).toEqual({ kind: "exception", code: "UNDERPAID", differenceAtomic: -1n });
});

it("records overpayment without changing expected revenue", () => {
  const result = reconcileTransfer(invoiceExpectation({ amountAtomic: 500n }), {
    token: USDC,
    receiver: RECEIVER,
    amountAtomic: 525n,
  });
  expect(result).toEqual({ kind: "settled", settledAtomic: 500n, excessAtomic: 25n });
});
```

- [ ] **Step 2: Write balanced-ledger and lease tests**

```ts
it("rejects an unbalanced journal", () => {
  expect(() => balancedJournal([
    { account: "AR", side: "credit", amountAtomic: 500n },
    { account: "CLEARING", side: "debit", amountAtomic: 499n },
  ])).toThrow("Journal is not balanced");
});

it("does not lease the same job twice", async () => {
  const first = await leaseNextJob(db, workerA, now);
  const second = await leaseNextJob(db, workerB, now);
  expect(first?.id).not.toBe(second?.id);
});
```

- [ ] **Step 3: Run package tests and verify failure**

Run: `pnpm --filter @proofpay/domain test && pnpm --filter @proofpay/database test`

Expected: FAIL because the packages are missing.

- [ ] **Step 4: Implement explicit state and reconciliation functions**

```ts
export function reconcileTransfer(expected: SettlementExpectation, actual: Transfer): ReconciliationResult {
  if (actual.token.toLowerCase() !== expected.token.toLowerCase()) return exception("WRONG_TOKEN");
  if (actual.receiver.toLowerCase() !== expected.receiver.toLowerCase()) return exception("WRONG_RECEIVER");
  const differenceAtomic = actual.amountAtomic - expected.amountAtomic;
  if (differenceAtomic < 0n) return { kind: "exception", code: "UNDERPAID", differenceAtomic };
  return { kind: "settled", settledAtomic: expected.amountAtomic, excessAtomic: differenceAtomic };
}
```

- [ ] **Step 5: Add the Prisma schema and transactional settlement application**

```ts
export async function applySettlementEvent(db: PrismaClient, event: FinalizedSettlement) {
  return db.$transaction(async (tx) => {
    const existing = await tx.settlement.findUnique({ where: { replayKey: event.replayKey } });
    if (existing) return existing;
    const settlement = await tx.settlement.create({ data: settlementData(event) });
    await tx.journalEntry.create({ data: invoiceJournalData(settlement) });
    await tx.invoice.update({ where: { id: event.obligationId }, data: { status: "SETTLED" } });
    return settlement;
  });
}
```

- [ ] **Step 6: Start PostgreSQL, run migrations, and run package tests**

Run: `docker compose up -d postgres && pnpm --filter @proofpay/database generate && pnpm --filter @proofpay/database prisma migrate dev --name init && pnpm --filter @proofpay/domain test && pnpm --filter @proofpay/database test`

Expected: all domain/database tests PASS against the test PostgreSQL database.

- [ ] **Step 7: Commit domain and persistence**

```bash
git add packages/domain packages/database docker-compose.yml
git commit -m "feat: add payment operations domain and ledger"
```

---

### Task 5: Add wallet authentication and organization authorization

**Files:**
- Create: `apps/web/package.json`
- Create: `apps/web/src/lib/auth/challenge.ts`
- Create: `apps/web/src/lib/auth/session.ts`
- Create: `apps/web/src/lib/auth/authorize.ts`
- Create: `apps/web/src/lib/organizations/service.ts`
- Create: `apps/web/src/app/api/auth/challenge/route.ts`
- Create: `apps/web/src/app/api/auth/verify/route.ts`
- Create: `apps/web/src/app/api/organizations/current/route.ts`
- Create: `apps/web/src/app/api/organizations/current/wallet/route.ts`
- Create: `apps/web/src/app/(app)/settings/page.tsx`
- Modify: `packages/database/prisma/schema.prisma`
- Test: `apps/web/src/lib/auth/challenge.test.ts`
- Test: `apps/web/src/lib/auth/session.test.ts`
- Test: `apps/web/src/lib/auth/authorize.test.ts`

**Interfaces:**
- Consumes: wallet address, one-time nonce, signed message, and organization membership.
- Produces: `issueChallenge`, `verifyChallenge`, `createSessionToken`, `readSession`, `requireRole`, `ensureOrganizationForWallet`, and owner-audited receiver-wallet changes.

- [ ] **Step 1: Write nonce replay, expiry, and role tests**

```ts
it("consumes a challenge once", async () => {
  const challenge = await issueChallenge(db, ADDRESS, now);
  await verifyChallenge(db, challenge.message, signature, ADDRESS, now);
  await expect(verifyChallenge(db, challenge.message, signature, ADDRESS, now))
    .rejects.toThrow("Challenge already used");
});

it("rejects an operator from owner-only wallet changes", () => {
  expect(() => requireRole({ role: "OPERATOR" }, "OWNER")).toThrow("Forbidden");
});

it("records an audit event with the previous and next receiver", async () => {
  await changeReceiverWallet(db, ownerSession, NEXT_RECEIVER);
  expect(await db.auditLog.findFirst()).toMatchObject({
    action: "RECEIVER_WALLET_CHANGED",
    previousValue: RECEIVER,
    nextValue: NEXT_RECEIVER,
  });
});
```

- [ ] **Step 2: Run focused tests and verify failure**

Run: `pnpm --filter @proofpay/web test -- src/lib/auth`

Expected: FAIL because auth modules are missing.

- [ ] **Step 3: Implement signature verification and HMAC session cookies**

```ts
export async function verifyChallenge(
  db: Db,
  message: string,
  signature: Hex,
  address: Address,
  now: Date,
) {
  const challenge = await requireUnusedChallenge(db, message, address, now);
  const valid = await verifyMessage({ address, message, signature });
  if (!valid) throw new Error("Invalid wallet signature");
  await consumeChallenge(db, challenge.id, now);
}

export function createSessionToken(payload: SessionPayload, secret: string) {
  const body = base64url(JSON.stringify(payload));
  const mac = createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${mac}`;
}
```

- [ ] **Step 4: Implement challenge, verification, and first-organization creation**

```ts
export async function POST(request: Request) {
  const { address } = AddressInput.parse(await request.json());
  const challenge = await issueChallenge(db, address, new Date());
  return Response.json(challenge);
}
```

On the first successful signature, call `ensureOrganizationForWallet(db, address)` to create one organization, one `OWNER` membership, and one audit event in the same transaction. Implement the receiver-wallet route with `requireRole(session, "OWNER")`, a fresh-signature requirement, and before/after audit values.

- [ ] **Step 5: Run auth tests and typecheck**

Run: `pnpm --filter @proofpay/web test -- src/lib/auth && pnpm --filter @proofpay/web typecheck`

Expected: PASS for valid signature, invalid signature, expiry, replay, cookie tampering, and role denial.

- [ ] **Step 6: Commit authentication**

```bash
git add apps/web packages/database/prisma
git commit -m "feat: add wallet authentication and organization roles"
```

---

### Task 6: Build the Web3 design system, landing page, and dashboard shell

**Files:**
- Create: `packages/ui/package.json`
- Create: `packages/ui/src/button.tsx`
- Create: `packages/ui/src/card.tsx`
- Create: `packages/ui/src/badge.tsx`
- Create: `packages/ui/src/table.tsx`
- Create: `packages/ui/src/proof-timeline.tsx`
- Create: `packages/ui/src/index.ts`
- Create: `apps/web/src/app/globals.css`
- Create: `apps/web/next.config.ts`
- Create: `apps/web/postcss.config.mjs`
- Create: `apps/web/tsconfig.json`
- Create: `apps/web/vitest.config.ts`
- Create: `apps/web/playwright.config.ts`
- Create: `apps/web/src/app/layout.tsx`
- Create: `apps/web/src/app/page.tsx`
- Create: `apps/web/src/app/(app)/layout.tsx`
- Create: `apps/web/src/app/(app)/overview/page.tsx`
- Create: `apps/web/src/components/app-sidebar.tsx`
- Create: `apps/web/src/components/network-status.tsx`
- Test: `apps/web/src/app/page.test.tsx`
- Test: `apps/web/src/components/app-sidebar.test.tsx`
- Test: `apps/web/e2e/shell.spec.ts`

**Interfaces:**
- Consumes: session and read-model summary data.
- Produces: shared UI primitives and stable routes for all later workflow pages.

- [ ] **Step 1: Write landing and navigation tests**

```tsx
it("explains the product before protocol details", () => {
  render(<Home />);
  expect(screen.getByRole("heading", { name: /know when money has truly settled/i })).toBeVisible();
  expect(screen.getByRole("link", { name: /launch app/i })).toHaveAttribute("href", "/overview");
  expect(screen.getByText("$49/month")).toBeVisible();
  expect(screen.getByText(/pricing is an alpha hypothesis/i)).toBeVisible();
});

it("shows every operations destination", () => {
  render(<AppSidebar />);
  for (const name of ["Overview", "Invoices", "Payroll", "Reconciliation", "Ledger", "Reports", "Settings"]) {
    expect(screen.getByRole("link", { name })).toBeVisible();
  }
});
```

- [ ] **Step 2: Run tests and verify the UI is absent**

Run: `pnpm --filter @proofpay/web test -- src/app/page.test.tsx src/components/app-sidebar.test.tsx`

Expected: FAIL because the components are missing.

- [ ] **Step 3: Implement shared primitives and CSS tokens**

```css
:root {
  --bg: #07090d;
  --surface: #0d1118;
  --surface-raised: #121824;
  --border: #223044;
  --text: #f4f7fb;
  --muted: #92a0b5;
  --cyan: #36d8ff;
  --mint: #42e8ae;
  --amber: #f5b942;
  --danger: #ff6178;
  color-scheme: dark;
}
```

- [ ] **Step 4: Implement the complete landing narrative, app shell, and proof timeline**

The landing page renders the approved sequence: hero, invoice-to-receipt flow, Invoice/Payroll/Reconciliation cards, manual-versus-ProofPay comparison, Attestcoin trust architecture, dashboard preview, Free/Team/Growth pricing with an Alpha-hypothesis note, security summary, FAQ, and `Launch App`/`Install Extension` calls to action.

```tsx
const steps = [
  "Transaction found",
  "Source block confirmed",
  "Attestcoin proof generated",
  "Semantics validated",
  "Creditcoin receipt finalized",
  "Ledger posted",
];

export function ProofTimeline({ current }: { current: number }) {
  return <ol aria-label="Settlement progress">{steps.map((step, index) => (
    <li aria-current={index === current ? "step" : undefined} key={step}>{step}</li>
  ))}</ol>;
}
```

- [ ] **Step 5: Run component, accessibility, and responsive shell checks**

Run: `pnpm --filter @proofpay/web test && pnpm --filter @proofpay/web test:e2e -- shell.spec.ts`

Expected: PASS at desktop and mobile viewports, including keyboard focus and reduced-motion assertions.

- [ ] **Step 6: Commit the product shell**

```bash
git add packages/ui apps/web
git commit -m "feat: add ProofPay landing and operations shell"
```

---

### Task 7: Deliver invoice creation and asynchronous settlement

**Files:**
- Create: `apps/web/src/app/(app)/invoices/page.tsx`
- Create: `apps/web/src/app/(app)/invoices/new/page.tsx`
- Create: `apps/web/src/app/(app)/invoices/[id]/page.tsx`
- Create: `apps/web/src/app/api/invoices/route.ts`
- Create: `apps/web/src/app/api/invoices/[id]/publish/route.ts`
- Create: `apps/web/src/app/api/invoices/[id]/submit-payment/route.ts`
- Create: `apps/web/src/lib/invoices/service.ts`
- Create: `apps/worker/package.json`
- Create: `apps/worker/src/index.ts`
- Create: `apps/worker/src/process-verification-job.ts`
- Create: `apps/worker/src/index-settlement-events.ts`
- Test: `apps/web/src/lib/invoices/service.test.ts`
- Test: `apps/web/src/app/api/invoices/route.test.ts`
- Test: `apps/worker/test/process-verification-job.test.ts`
- Test: `apps/worker/test/index-settlement-events.test.ts`
- Test: `apps/web/e2e/invoice.spec.ts`

**Interfaces:**
- Consumes: authenticated organization, invoice input, source tx hash, `AttestcoinClient`, and `ProofPaySettlement` ABI.
- Produces: `createInvoice`, `publishInvoice`, `submitInvoicePayment`, `processVerificationJob`, and idempotent `indexSettlementEvents`.

- [ ] **Step 1: Write invoice service and idempotency tests**

```ts
it("returns the existing invoice for a repeated idempotency key", async () => {
  const first = await createInvoice(db, command, "invoice-key-1");
  const second = await createInvoice(db, command, "invoice-key-1");
  expect(second.id).toBe(first.id);
});

it("opens an invoice only after its Creditcoin registration receipt", async () => {
  const invoice = await createInvoice(db, command, "invoice-key-2");
  expect(invoice.status).toBe("DRAFT");
  const published = await publishInvoice(db, relayer, invoice.id);
  expect(published.status).toBe("OPEN");
  expect(published.registrationTxHash).toMatch(/^0x[0-9a-f]{64}$/);
});

it("queues one verification for repeated tx submission", async () => {
  await submitInvoicePayment(db, org.id, invoice.id, TX_HASH, "verify-key-1");
  await submitInvoicePayment(db, org.id, invoice.id, TX_HASH, "verify-key-1");
  expect(await db.verificationJob.count()).toBe(1);
});
```

- [ ] **Step 2: Write worker waiting and finalized-event tests**

```ts
it("moves an unavailable proof to WAITING_ATTESTATION", async () => {
  proofClient.getProof.mockRejectedValue(new ProofNotReadyError());
  await processVerificationJob(job.id, deps);
  expect(await readJob(job.id)).toMatchObject({ status: "WAITING_ATTESTATION" });
});

it("does not post the ledger before a finalized event", async () => {
  await processVerificationJob(job.id, deps);
  expect(await db.settlement.count()).toBe(0);
  expect(await db.journalEntry.count()).toBe(0);
});
```

- [ ] **Step 3: Run focused tests and verify failure**

Run: `pnpm --filter @proofpay/web test -- invoices && pnpm --filter @proofpay/worker test`

Expected: FAIL because invoice and worker files are missing.

- [ ] **Step 4: Implement invoice routes, service, and job creation**

```ts
export async function submitInvoicePayment(
  db: Db,
  organizationId: string,
  invoiceId: string,
  txHash: Hex,
  key: string,
) {
  return db.verificationJob.upsert({
    where: { organizationId_idempotencyKey: { organizationId, idempotencyKey: key } },
    update: {},
    create: { invoiceId, sourceTxHash: txHash, status: "QUEUED", idempotencyKey: key },
  });
}
```

`publishInvoice` calls the relayer's `registerInvoice`, waits for the Creditcoin receipt, and changes `DRAFT` to `OPEN` only after success. A reverted or uncertain registration leaves the invoice in `DRAFT` and records the attempted transaction hash when available.

- [ ] **Step 5: Implement proof processing and event-authoritative indexing**

```ts
export async function processVerificationJob(jobId: string, deps: WorkerDeps) {
  const job = await deps.jobs.requireLeased(jobId);
  try {
    const proof = await deps.attestcoin.getProof({ chainKey: job.chainKey, txHash: job.sourceTxHash });
    const creditcoinTxHash = await deps.settlement.submitInvoice(job.invoiceId, proof);
    await deps.jobs.markSubmitted(job.id, creditcoinTxHash);
  } catch (error) {
    if (error instanceof ProofNotReadyError) return deps.jobs.waitForAttestation(job.id);
    return deps.jobs.fail(job.id, classifyWorkerError(error));
  }
}
```

- [ ] **Step 6: Implement invoice pages and proof progress**

```tsx
export function InvoiceStatus({ invoice }: { invoice: InvoiceView }) {
  return invoice.verification
    ? <ProofTimeline current={invoice.verification.progressIndex} />
    : <Badge tone={invoice.status === "SETTLED" ? "success" : "neutral"}>{invoice.status}</Badge>;
}
```

- [ ] **Step 7: Run invoice unit, worker, and browser tests**

Run: `pnpm --filter @proofpay/web test && pnpm --filter @proofpay/worker test && pnpm --filter @proofpay/web test:e2e -- invoice.spec.ts`

Expected: PASS for create, publish, tx submission, proof waiting, event settlement, overpayment exception, and duplicate submission.

- [ ] **Step 8: Commit the first vertical workflow**

```bash
git add apps/web apps/worker packages
git commit -m "feat: settle invoices through Attestcoin"
```

---

### Task 8: Deliver atomic payroll operations

**Files:**
- Create: `apps/web/src/app/(app)/payroll/page.tsx`
- Create: `apps/web/src/app/(app)/payroll/new/page.tsx`
- Create: `apps/web/src/app/(app)/payroll/[id]/page.tsx`
- Create: `apps/web/src/app/api/payruns/route.ts`
- Create: `apps/web/src/app/api/payruns/[id]/approve/route.ts`
- Create: `apps/web/src/app/api/payruns/[id]/submit-payment/route.ts`
- Create: `apps/web/src/lib/payroll/service.ts`
- Test: `apps/web/src/lib/payroll/service.test.ts`
- Test: `apps/web/src/app/api/payruns/route.test.ts`
- Test: `apps/worker/test/payroll-settlement.test.ts`
- Test: `apps/web/e2e/payroll.spec.ts`

**Interfaces:**
- Consumes: owner-approved pay run, `BatchPay` ABI/address, source transaction hash, and payroll settlement event.
- Produces: `createPayRun`, `approvePayRun`, `buildBatchPayRequest`, and atomic payroll journal posting.

- [ ] **Step 1: Write approval, batch encoding, and atomic-state tests**

```ts
it("requires OWNER to approve a pay run", async () => {
  await expect(approvePayRun(db, relayer, payRun.id, operatorSession)).rejects.toThrow("Forbidden");
});

it("marks approval complete only after Creditcoin commitment registration", async () => {
  const approved = await approvePayRun(db, relayer, payRun.id, ownerSession);
  expect(approved.status).toBe("APPROVED");
  expect(approved.registrationTxHash).toMatch(/^0x[0-9a-f]{64}$/);
});

it("keeps every item unresolved when one committed transfer is absent", async () => {
  await applyRejectedPayrollProof(db, payRun.id, "INCOMPLETE_PAY_RUN");
  expect((await readPayRun(payRun.id)).items.every((item) => item.status === "UNPAID")).toBe(true);
});
```

- [ ] **Step 2: Run payroll tests and verify failure**

Run: `pnpm --filter @proofpay/web test -- payroll && pnpm --filter @proofpay/worker test -- payroll-settlement.test.ts`

Expected: FAIL because payroll services are missing.

- [ ] **Step 3: Implement pay-run commands, deterministic commitment hash, and Creditcoin registration**

```ts
export function payRunCommitment(items: readonly PayItemInput[]) {
  return keccak256(encodeAbiParameters(
    parseAbiParameters("address token, address[] recipients, uint256[] amounts"),
    [items[0].token, items.map((item) => item.receiver), items.map((item) => item.amountAtomic)],
  ));
}
```

`approvePayRun` validates at least one item, requires `OWNER`, submits `registerPayRun` through the relayer, and stores `APPROVED` only after the Creditcoin transaction succeeds.

- [ ] **Step 4: Implement `BatchPay` request and proof submission**

```ts
export function buildBatchPayRequest(payRun: ApprovedPayRun) {
  return {
    address: BATCH_PAY_ADDRESS,
    abi: batchPayAbi,
    functionName: "pay" as const,
    args: [payRun.onchainId, payRun.token, payRun.items.map((i) => i.receiver), payRun.items.map((i) => i.amountAtomic)],
  };
}
```

- [ ] **Step 5: Implement payroll pages and owner approval UX**

```tsx
<Button disabled={!payRun.canApprove} onClick={approve}>Approve pay run</Button>
<Button disabled={payRun.status !== "APPROVED"} onClick={payBatch}>Pay batch on Sepolia</Button>
```

- [ ] **Step 6: Run payroll tests and browser flow**

Run: `pnpm --filter @proofpay/web test && pnpm --filter @proofpay/worker test && pnpm --filter @proofpay/web test:e2e -- payroll.spec.ts`

Expected: PASS for draft, owner approval, transaction request, proof progress, atomic settlement, and incomplete-batch rejection.

- [ ] **Step 7: Commit payroll operations**

```bash
git add apps/web apps/worker packages/domain packages/database
git commit -m "feat: add attested batch payroll"
```

---

### Task 9: Deliver reconciliation, ledger views, and reports

**Files:**
- Create: `apps/web/src/app/(app)/reconciliation/page.tsx`
- Create: `apps/web/src/app/(app)/ledger/page.tsx`
- Create: `apps/web/src/app/(app)/reports/page.tsx`
- Create: `apps/web/src/app/api/reconciliation/route.ts`
- Create: `apps/web/src/app/api/reports/route.ts`
- Create: `apps/web/src/lib/reconciliation/service.ts`
- Create: `apps/web/src/lib/reports/service.ts`
- Test: `apps/web/src/lib/reconciliation/service.test.ts`
- Test: `apps/web/src/lib/reports/service.test.ts`
- Test: `apps/web/e2e/reconciliation.spec.ts`

**Interfaces:**
- Consumes: verified transfer facts, open obligations, settlements, journals, and date range.
- Produces: exact match or explicit exception, immutable ledger view, and deterministic period report.

- [ ] **Step 1: Write matching-priority and report-total tests**

```ts
it("matches one exact open obligation before reporting NO_MATCH", async () => {
  const result = await reconcileVerifiedTransfer(db, verifiedTransfer);
  expect(result).toMatchObject({ kind: "match", obligationId: invoice.id });
});

it("builds totals only from posted journal lines", async () => {
  const report = await buildPeriodReport(db, org.id, { from, to });
  expect(report.totals).toEqual({ receivablesSettledAtomic: 500n, payrollPaidAtomic: 300n });
});
```

- [ ] **Step 2: Run reconciliation tests and verify failure**

Run: `pnpm --filter @proofpay/web test -- reconciliation reports`

Expected: FAIL because services and pages are missing.

- [ ] **Step 3: Implement deterministic matching and exception persistence**

```ts
export async function reconcileVerifiedTransfer(db: Db, transfer: VerifiedTransfer) {
  const candidates = await findOpenObligations(db, transfer.token, transfer.receiver);
  const exact = candidates.find((item) => item.amountAtomic === transfer.amountAtomic);
  if (exact) return { kind: "match" as const, obligationId: exact.id };
  const underpaid = candidates.find((item) => transfer.amountAtomic < item.amountAtomic);
  return underpaid
    ? persistException(db, transfer, underpaid.id, "UNDERPAID")
    : persistException(db, transfer, null, "NO_MATCH");
}
```

- [ ] **Step 4: Implement report projection and CSV export with native APIs**

```ts
export function reportCsv(rows: readonly ReportRow[]) {
  return ["date,type,reference,token,amount,status", ...rows.map((row) =>
    [row.date, row.type, row.reference, row.token, row.amount, row.status].map(csvCell).join(",")
  )].join("\n");
}
```

- [ ] **Step 5: Implement operations pages and exception actions**

```tsx
<Table caption="Reconciliation exceptions">
  {exceptions.map((item) => <ExceptionRow key={item.id} exception={item} />)}
</Table>
```

- [ ] **Step 6: Run service and browser tests**

Run: `pnpm --filter @proofpay/web test && pnpm --filter @proofpay/web test:e2e -- reconciliation.spec.ts`

Expected: PASS for exact match, every supported exception, balanced ledger display, date filtering, and CSV escaping.

- [ ] **Step 7: Commit operations reporting**

```bash
git add apps/web packages/domain packages/database
git commit -m "feat: reconcile settlements and report operations"
```

---

### Task 10: Build the browser companion and public receipts

**Files:**
- Create: `apps/extension/package.json`
- Create: `apps/extension/manifest.json`
- Create: `apps/extension/src/service-worker.ts`
- Create: `apps/extension/src/extract-tx-hash.ts`
- Create: `apps/extension/src/sidepanel/index.html`
- Create: `apps/extension/src/sidepanel/main.tsx`
- Create: `apps/extension/src/sidepanel/app.tsx`
- Create: `apps/extension/src/api.ts`
- Create: `apps/extension/vite.config.ts`
- Create: `apps/extension/scripts/copy-manifest.mjs`
- Test: `apps/extension/test/extract-tx-hash.test.ts`
- Test: `apps/extension/test/manifest.test.ts`
- Test: `apps/extension/test/sidepanel.test.tsx`
- Create: `apps/web/src/app/receipts/[publicId]/page.tsx`
- Test: `apps/web/src/app/receipts/[publicId]/page.test.tsx`

**Interfaces:**
- Consumes: selected text or URL, ProofPay API, open obligation list, verification status, and public receipt ID.
- Produces: `extractTxHash`, context-menu-to-side-panel handoff, verification submission, status polling, and a privacy-limited public receipt.

- [ ] **Step 1: Write strict extraction and manifest-permission tests**

```ts
it("extracts one EVM transaction hash from an explorer URL", () => {
  expect(extractTxHash(`https://sepolia.etherscan.io/tx/0x${"ab".repeat(32)}`))
    .toBe(`0x${"ab".repeat(32)}`);
});

it("declares only approved permissions", async () => {
  expect(manifest.permissions.sort()).toEqual(["activeTab", "contextMenus", "sidePanel", "storage"].sort());
  expect(manifest.host_permissions).toBeUndefined();
});
```

- [ ] **Step 2: Run extension tests and verify failure**

Run: `pnpm --filter @proofpay/extension test`

Expected: FAIL because the extension is missing.

- [ ] **Step 3: Implement explicit context-menu capture**

```ts
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: "proofpay-verify", title: "Verify with ProofPay", contexts: ["selection", "link"] });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const txHash = extractTxHash(info.selectionText ?? info.linkUrl ?? "");
  if (!txHash || !tab?.id) return;
  await chrome.storage.session.set({ pendingTxHash: txHash });
  await chrome.sidePanel.open({ tabId: tab.id });
});
```

- [ ] **Step 4: Implement the four-state side panel**

```tsx
type PanelState =
  | { kind: "detect" }
  | { kind: "match"; txHash: Hex; obligations: ObligationSummary[] }
  | { kind: "verifying"; jobId: string; progress: number }
  | { kind: "result"; status: "SETTLED" | "MISMATCH" | "DUPLICATE" | "VERIFICATION_FAILED"; receiptUrl?: string };
```

- [ ] **Step 5: Add a native Vite build and implement the public receipt privacy projection**

```ts
// apps/extension/vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        sidepanel: "src/sidepanel/index.html",
        worker: "src/service-worker.ts",
      },
      output: { entryFileNames: "[name].js" },
    },
  },
});
```

```ts
export const publicReceipt = (settlement: SettlementView) => ({
  publicId: settlement.publicId,
  status: "SETTLED" as const,
  token: settlement.tokenSymbol,
  amount: settlement.displayAmount,
  sourceTxHash: settlement.sourceTxHash,
  creditcoinTxHash: settlement.creditcoinTxHash,
  settledAt: settlement.settledAt,
});
```

- [ ] **Step 6: Build and inspect extension output**

Run: `pnpm --filter @proofpay/extension test && pnpm --filter @proofpay/extension build`

Expected: tests PASS; build contains local executable code only and the manifest contains only the approved permissions.

- [ ] **Step 7: Run public receipt tests**

Run: `pnpm --filter @proofpay/web test -- receipts`

Expected: PASS and no organization email, client name, invoice memo, or payroll memo is rendered.

- [ ] **Step 8: Commit browser and receipt surfaces**

```bash
git add apps/extension apps/web/src/app/receipts
git commit -m "feat: add contextual verification extension"
```

---

### Task 11: Verify live testnet paths and prepare the release

**Files:**
- Create: `scripts/deploy-source.ts`
- Create: `scripts/deploy-creditcoin.ts`
- Create: `scripts/seed-demo.ts`
- Create: `scripts/live-rehearsal.ts`
- Create: `scripts/capture-evidence.ts`
- Create: `Dockerfile.worker`
- Create: `deployments/testnet.json`
- Create: `evidence/live-testnet.json`
- Create: `apps/web/src/app/api/health/route.ts`
- Create: `apps/worker/src/health.ts`
- Test: `apps/web/src/app/api/health/route.test.ts`
- Test: `apps/worker/test/health.test.ts`
- Create: `README.md`
- Create: `docs/architecture.md`
- Create: `docs/attestcoin-integration.md`
- Create: `docs/threat-model.md`
- Create: `docs/api.md`
- Create: `docs/submission/demo-script.md`
- Create: `docs/submission/checklist.md`
- Create: `apps/web/e2e/live-testnet.spec.ts`
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: deployed contract addresses, test wallets, test USDC, proof API, Creditcoin RPC, and the three completed workflows.
- Produces: reproducible deployment, three live evidence records, health checks, CI, documentation, and submission-ready demo steps.

- [ ] **Step 1: Write the rehearsal assertions before deployment**

```ts
test("records invoice, payroll, and rejection evidence", async () => {
  const evidence = await runLiveRehearsal(env);
  expect(evidence.invoice.status).toBe("SETTLED");
  expect(evidence.payroll.status).toBe("SETTLED");
  expect(["UNDERPAID", "DUPLICATE_TRANSACTION"]).toContain(evidence.rejection.code);
  expect(evidence.invoice.sourceTxHash).toMatch(/^0x[0-9a-f]{64}$/);
  expect(evidence.invoice.creditcoinTxHash).toMatch(/^0x[0-9a-f]{64}$/);
});
```

- [ ] **Step 2: Run all local verification before using testnet funds**

Run: `pnpm test && pnpm typecheck && pnpm build && cd contracts && forge test -vv`

Expected: every local test, typecheck, build, fuzz test, and invariant test PASS.

- [ ] **Step 3: Deploy source and Creditcoin contracts**

Run: `pnpm tsx scripts/deploy-source.ts && pnpm tsx scripts/deploy-creditcoin.ts`

Expected: scripts print valid Sepolia `BatchPay` and Creditcoin `ProofPaySettlement` addresses and save non-secret addresses to `deployments/testnet.json`.

- [ ] **Step 4: Execute the three live rehearsals**

Run: `pnpm tsx scripts/live-rehearsal.ts`

Expected: one invoice settlement, one payroll settlement, and one deterministic underpayment or duplicate rejection are confirmed and written to `evidence/live-testnet.json`.

- [ ] **Step 5: Run the deployed browser path**

Run: `pnpm --filter @proofpay/web test:e2e -- live-testnet.spec.ts`

Expected: PASS while displaying explorer links, proof progress, Creditcoin receipt, balanced ledger entries, and the rejected negative path.

- [ ] **Step 6: Add health checks and CI**

The web health route returns database reachability and the last indexed Creditcoin block. The worker health probe returns its heartbeat timestamp, leased job count, and last successful proof submission without exposing secrets.

```yaml
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 11.22.0 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm test
      - run: pnpm typecheck
      - run: pnpm build
      - uses: foundry-rs/foundry-toolchain@v1
      - run: cd contracts && forge test -vv
```

- [ ] **Step 7: Write documentation from verified commands and evidence**

Document the exact environment variables, setup commands, contract addresses, Attestcoin flow, trust boundaries, API examples, known testnet limitations, and the five-minute demo sequence. Every command in `README.md` must be rerun from a clean checkout before commit.

- [ ] **Step 8: Run the final release gate**

Run: `pnpm test && pnpm typecheck && pnpm build && cd contracts && forge test -vv && git diff --check && git status --short`

Expected: all checks PASS; only intentionally generated, documented evidence files are present; no secrets or unexpected untracked files appear.

- [ ] **Step 9: Commit the verified Alpha release**

```bash
git add README.md docs scripts deployments evidence Dockerfile.worker .github apps/web/src/app/api/health apps/worker/src/health.ts apps/worker/test/health.test.ts
git commit -m "release: prepare ProofPay Alpha submission"
```

## Execution Order and Review Gates

1. Tasks 1–4 establish reusable proof, contract, domain, and persistence foundations.
2. Task 5 closes the authentication trust boundary before financial routes are exposed.
3. Task 6 establishes the visual system once, before workflow pages multiply.
4. Task 7 is the first full production slice and must pass live-like integration before payroll begins.
5. Tasks 8–10 add payroll, finance operations, and the browser acquisition surface without changing settlement authority.
6. Task 11 runs only after every local gate passes and produces submission evidence.

At every task boundary, review the diff for scope, run the named checks, and commit only that task's deliverable. If an interface must change, update this plan and all downstream interface declarations before implementation continues.
