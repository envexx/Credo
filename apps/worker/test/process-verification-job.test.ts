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
