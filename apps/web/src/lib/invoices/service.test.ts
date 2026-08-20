import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { createInvoice, publishInvoice, submitInvoicePayment } from "./service";

const db = new PrismaClient({ datasourceUrl: process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/proofpay_test?schema=public" });
const token = "0x0000000000000000000000000000000000000001";
const receiver = "0x0000000000000000000000000000000000000002";
const txHash = `0x${"ab".repeat(32)}`;

beforeAll(async () => {
  const [database] = await db.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`;
  if (database?.name !== "proofpay_test") throw new Error("Refusing to clean a non-test database");
  await db.$executeRawUnsafe('TRUNCATE TABLE "Organization" CASCADE');
});
afterAll(() => db.$disconnect());

it("keeps invoice creation, publication, and payment submission idempotent and tenant-bound", async () => {
  const organization = await db.organization.create({ data: { name: "Invoice test", receiverAddress: receiver } });
  const other = await db.organization.create({ data: { name: "Other", receiverAddress: receiver } });
  const command = { organizationId: organization.id, token, receiver, amountAtomic: 500n, expiresAt: new Date("2030-01-01") };
  const first = await createInvoice(db, command, "create-1", new Date("2029-01-01"));
  expect((await createInvoice(db, command, "create-1", new Date("2029-01-01"))).id).toBe(first.id);
  await expect(createInvoice(db, { ...command, amountAtomic: 501n }, "create-1", new Date("2029-01-01"))).rejects.toThrow("conflict");

  const relayer = { registerInvoice: vi.fn().mockResolvedValue(`0x${"cd".repeat(32)}`), waitForReceipt: vi.fn().mockResolvedValue("success" as const) };
  expect((await publishInvoice(db, relayer, organization.id, first.id)).status).toBe("OPEN");
  expect(relayer.registerInvoice).toHaveBeenCalledOnce();
  await expect(publishInvoice(db, relayer, other.id, first.id)).rejects.toThrow("not found");

  const job = await submitInvoicePayment(db, organization.id, first.id, 1n, txHash, "pay-1");
  expect((await submitInvoicePayment(db, organization.id, first.id, 1n, txHash, "pay-1")).id).toBe(job.id);
  await expect(submitInvoicePayment(db, other.id, first.id, 1n, txHash, "pay-2")).rejects.toThrow("not found");
  expect(await db.verificationJob.count()).toBe(1);
});
