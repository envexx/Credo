import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { approvePayRun, buildBatchPayRequest, createPayRun, payRunCommitment, submitPayRunPayment } from "./service";

const db = new PrismaClient({ datasourceUrl: process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/proofpay_test?schema=public" });
const token = "0x0000000000000000000000000000000000000001";
const items = [{ receiver: "0x0000000000000000000000000000000000000002", amountAtomic: 100n }, { receiver: "0x0000000000000000000000000000000000000003", amountAtomic: 200n }];
beforeAll(async () => { const [database] = await db.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`; if (database?.name !== "proofpay_test") throw new Error("Refusing to clean a non-test database"); await db.$executeRawUnsafe('TRUNCATE TABLE "Organization" CASCADE'); });
afterAll(() => db.$disconnect());

it("creates, approves, and submits one deterministic pay run idempotently", async () => {
  const organization = await db.organization.create({ data: { name: "Payroll test", receiverAddress: items[0]!.receiver } });
  const command = { organizationId: organization.id, token, items, expiresAt: new Date("2030-01-01") };
  const first = await createPayRun(db, command, "create-payroll", new Date("2029-01-01"));
  expect((await createPayRun(db, command, "create-payroll", new Date("2029-01-01"))).id).toBe(first.id);
  expect(first.commitment).toBe(payRunCommitment(token, items));
  await expect(createPayRun(db, { ...command, items: [{ ...items[0]!, amountAtomic: 101n }] }, "create-payroll", new Date("2029-01-01"))).rejects.toThrow("conflict");

  const relayer = { registerPayRun: vi.fn().mockResolvedValue(`0x${"ab".repeat(32)}`), waitForReceipt: vi.fn().mockResolvedValue("success" as const) };
  await expect(approvePayRun(db, relayer, organization.id, first.id, { role: "OPERATOR" })).rejects.toThrow("Forbidden");
  const approved = await approvePayRun(db, relayer, organization.id, first.id, { role: "OWNER" });
  expect(approved.status).toBe("APPROVED"); expect(relayer.registerPayRun).toHaveBeenCalledOnce();
  expect(buildBatchPayRequest(approved, "0x0000000000000000000000000000000000000004").args[3]).toEqual([100n, 200n]);

  const txHash = `0x${"cd".repeat(32)}`;
  const job = await submitPayRunPayment(db, organization.id, first.id, 1n, txHash, "pay-payroll");
  expect((await submitPayRunPayment(db, organization.id, first.id, 1n, txHash, "pay-payroll")).id).toBe(job.id);
  expect(await db.verificationJob.count()).toBe(1);
  expect((await db.payRun.findUniqueOrThrow({ where: { id: first.id } })).status).toBe("PROOF_PENDING");
});
