import { ProofNotReadyError } from "@proofpay/attestcoin";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { processVerificationJob } from "../src/process-verification-job";

const db = new PrismaClient({ datasourceUrl: process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/proofpay_test?schema=public" });
afterAll(() => db.$disconnect());

beforeAll(async () => {
  const [database] = await db.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`;
  if (database?.name !== "proofpay_test") throw new Error("Refusing to clean a non-test database");
  await db.$executeRawUnsafe('TRUNCATE TABLE "Organization" CASCADE');
});

it("waits without settlement rows when Attestcoin proof is not ready", async () => {
  const organization = await db.organization.create({ data: { name: "Worker test", receiverAddress: "0x0000000000000000000000000000000000000002" } });
  const invoice = await db.invoice.create({ data: { organizationId: organization.id, onchainId: `0x${"11".repeat(32)}`, status: "PROOF_PENDING", token: "0x0000000000000000000000000000000000000001", receiver: organization.receiverAddress, amountAtomic: 500n, expiresAt: new Date("2030-01-01") } });
  const job = await db.verificationJob.create({ data: { organizationId: organization.id, invoiceId: invoice.id, sourceChainKey: 1n, sourceTxHash: `0x${"22".repeat(32)}`, idempotencyKey: "worker-1", attempts: 1, leasedBy: "worker", leaseExpiresAt: new Date("2030-01-01") } });
  const submitInvoice = vi.fn();
  const result = await processVerificationJob(job.id, { db, workerId: "worker", now: () => new Date("2029-01-01"), attestcoin: { getProof: vi.fn().mockRejectedValue(new ProofNotReadyError("not ready")) }, settlement: { submitInvoice, submitPayRun: vi.fn() } });
  expect(result.status).toBe("WAITING_ATTESTATION");
  expect(submitInvoice).not.toHaveBeenCalled();
  expect(await db.settlement.count()).toBe(0);
  expect(await db.journalEntry.count()).toBe(0);
});

it("recovers a submitted transaction and finalizes its ledger from the confirmed event", async () => {
  const organization = await db.organization.create({ data: { name: "Confirmation test", receiverAddress: "0x0000000000000000000000000000000000000003" } });
  const onchainId = `0x${"33".repeat(32)}`; const sourceTxHash = `0x${"44".repeat(32)}`; const creditcoinTxHash = `0x${"55".repeat(32)}`;
  const invoice = await db.invoice.create({ data: { organizationId: organization.id, onchainId, status: "PROOF_PENDING", token: "0x0000000000000000000000000000000000000001", receiver: organization.receiverAddress, amountAtomic: 500n, expiresAt: new Date("2030-01-01") } });
  const job = await db.verificationJob.create({ data: { organizationId: organization.id, invoiceId: invoice.id, status: "SUBMITTED_TO_CREDITCOIN", sourceChainKey: 1n, sourceTxHash, creditcoinTxHash, idempotencyKey: "worker-confirm", attempts: 1, leasedBy: "worker", leaseExpiresAt: new Date("2030-01-01") } });
  const confirm = vi.fn().mockResolvedValue({ onchainObligationId: onchainId, replayKey: `0x${"66".repeat(32)}`, sourceChainKey: 1n, sourceBlockHeight: 10n, sourceTransactionIndex: 2n, sourceTxHash, sourceLogIndex: 0, creditcoinTxHash, creditcoinLogIndex: 0, token: invoice.token, sender: "0x0000000000000000000000000000000000000004", receiver: invoice.receiver, settledAmountAtomic: 500n, excessAmountAtomic: 0n, finalizedAt: new Date("2029-01-01") });
  const result = await processVerificationJob(job.id, { db, workerId: "worker", now: () => new Date("2029-01-01"), attestcoin: { getProof: vi.fn() }, settlement: { submitInvoice: vi.fn(), submitPayRun: vi.fn(), confirm } });
  expect(result.status).toBe("CONFIRMED");
  expect(confirm).toHaveBeenCalledOnce();
  expect((await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).status).toBe("SETTLED");
  expect(await db.journalLine.count({ where: { journalEntry: { settlement: { invoiceId: invoice.id } } } })).toBe(2);
});

it("turns deterministic underpayment into a terminal reconciliation exception", async () => {
  const organization = await db.organization.create({ data: { name: "Underpayment test", receiverAddress: "0x0000000000000000000000000000000000000005" } });
  const invoice = await db.invoice.create({ data: { organizationId: organization.id, onchainId: `0x${"77".repeat(32)}`, status: "PROOF_PENDING", token: "0x0000000000000000000000000000000000000001", receiver: organization.receiverAddress, amountAtomic: 500n, expiresAt: new Date("2030-01-01") } });
  const job = await db.verificationJob.create({ data: { organizationId: organization.id, invoiceId: invoice.id, sourceChainKey: 1n, sourceTxHash: `0x${"88".repeat(32)}`, idempotencyKey: "worker-underpaid", attempts: 1, leasedBy: "worker", leaseExpiresAt: new Date("2030-01-01") } });
  const result = await processVerificationJob(job.id, { db, workerId: "worker", now: () => new Date("2029-01-01"), attestcoin: { getProof: vi.fn().mockResolvedValue({}) }, settlement: { submitInvoice: vi.fn().mockRejectedValue(new Error("execution reverted: UNDERPAID")), submitPayRun: vi.fn() } });
  expect(result.status).toBe("TERMINAL_FAILED");
  await expect(db.reconciliationException.findFirstOrThrow({ where: { invoiceId: invoice.id } })).resolves.toMatchObject({ code: "UNDERPAID", resolvedAt: null });
  expect((await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).status).toBe("PROOF_PENDING");
});
