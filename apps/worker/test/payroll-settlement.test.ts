import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, expect, it } from "vitest";
import { indexSettlementEvents } from "../src/index-settlement-events";

const db = new PrismaClient({ datasourceUrl: process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/proofpay_test?schema=public" });
beforeAll(async () => { const [database] = await db.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`; if (database?.name !== "proofpay_test") throw new Error("Refusing to clean a non-test database"); await db.$executeRawUnsafe('TRUNCATE TABLE "Organization" CASCADE'); });
afterAll(() => db.$disconnect());

it("atomically finalizes every payroll item and one balanced journal", async () => {
  const organization = await db.organization.create({ data: { name: "Payroll event", receiverAddress: "0x0000000000000000000000000000000000000002" } });
  const onchainId = `0x${"11".repeat(32)}`; const sourceTxHash = `0x${"22".repeat(32)}`;
  const draft = await db.payRun.create({ data: { organizationId: organization.id, onchainId, token: "0x0000000000000000000000000000000000000001", totalAmountAtomic: 300n, expiresAt: new Date("2030-01-01"), items: { create: [{ receiver: "0x0000000000000000000000000000000000000002", amountAtomic: 100n, position: 0 }, { receiver: "0x0000000000000000000000000000000000000003", amountAtomic: 200n, position: 1 }] } } });
  const payRun = await db.payRun.update({ where: { id: draft.id }, data: { status: "PROOF_PENDING" }, include: { items: true } });
  await db.verificationJob.create({ data: { organizationId: organization.id, payRunId: payRun.id, status: "SUBMITTED_TO_CREDITCOIN", sourceChainKey: 1n, sourceTxHash, idempotencyKey: "payroll-event" } });
  await indexSettlementEvents(db, [{ onchainObligationId: onchainId, replayKey: `0x${"33".repeat(32)}`, sourceChainKey: 1n, sourceBlockHeight: 10n, sourceTransactionIndex: 2n, sourceTxHash, sourceLogIndex: 0, creditcoinTxHash: `0x${"44".repeat(32)}`, creditcoinLogIndex: 0, token: payRun.token, sender: "0x0000000000000000000000000000000000000005", receiver: "0x0000000000000000000000000000000000000000", settledAmountAtomic: 300n, excessAmountAtomic: 0n, finalizedAt: new Date("2029-01-01") }]);
  expect((await db.payRun.findUniqueOrThrow({ where: { id: payRun.id } })).status).toBe("SETTLED");
  expect((await db.payItem.findMany({ where: { payRunId: payRun.id } })).every((item) => item.status === "SETTLED")).toBe(true);
  expect(await db.journalLine.count()).toBe(2); expect((await db.verificationJob.findFirstOrThrow()).status).toBe("CONFIRMED");
});
