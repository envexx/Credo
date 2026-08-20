import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "../src/client";
import { leaseNextJob } from "../src/jobs";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/proofpay_test?schema=public";
const db = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });

async function cleanDatabase() {
  const [database] = await db.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`;
  if (database?.name !== "proofpay_test") throw new Error("Refusing to clean a non-test database");
  await db.$executeRawUnsafe(
    'TRUNCATE TABLE "JournalLine", "JournalEntry", "ReconciliationException", "Settlement", "VerificationJob", "PayItem", "PayRun", "Invoice", "Wallet", "Counterparty", "Report", "LedgerAccount", "Organization" CASCADE',
  );
}

describe("leaseNextJob", () => {
  beforeAll(cleanDatabase);
  beforeEach(cleanDatabase);
  afterAll(() => db.$disconnect());

  it("allows only one of two concurrent workers to lease one queued job", async () => {
    const now = new Date("2026-08-20T00:00:00.000Z");
    const organization = await db.organization.create({ data: { name: "Lease test" } });
    const invoice = await db.invoice.create({
      data: {
        organizationId: organization.id,
        status: "PROOF_PENDING",
        token: "0xtoken",
        receiver: "0xreceiver",
        amountAtomic: 500n,
        expiresAt: new Date("2030-01-01T00:00:00.000Z"),
      },
    });
    const queued = await db.verificationJob.create({
      data: {
        organizationId: organization.id,
        invoiceId: invoice.id,
        sourceChainKey: 1n,
        sourceTxHash: "0xsource",
        idempotencyKey: "lease-1",
        availableAt: now,
      },
    });

    const workerA = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
    const workerB = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
    const leases = await Promise.all([
      leaseNextJob(workerA, "worker-a", now),
      leaseNextJob(workerB, "worker-b", now),
    ]).finally(() => Promise.all([workerA.$disconnect(), workerB.$disconnect()]));

    expect(leases.filter((lease) => lease?.id === queued.id)).toHaveLength(1);
    expect(leases.filter((lease) => lease === null)).toHaveLength(1);
  });

  it("reclaims a job only after its bounded lease expires", async () => {
    const now = new Date("2026-08-20T00:00:00.000Z");
    const organization = await db.organization.create({ data: { name: "Reclaim test" } });
    const invoice = await db.invoice.create({
      data: {
        organizationId: organization.id,
        status: "PROOF_PENDING",
        token: "0xtoken",
        receiver: "0xreceiver",
        amountAtomic: 500n,
        expiresAt: new Date("2030-01-01T00:00:00.000Z"),
      },
    });
    const queued = await db.verificationJob.create({
      data: {
        organizationId: organization.id,
        invoiceId: invoice.id,
        sourceChainKey: 1n,
        sourceTxHash: "0xsource",
        idempotencyKey: "reclaim-1",
        availableAt: now,
      },
    });

    expect((await leaseNextJob(db, "worker-a", now))?.id).toBe(queued.id);
    expect(await leaseNextJob(db, "worker-b", new Date(now.getTime() + 29_999))).toBeNull();
    expect(await leaseNextJob(db, "worker-b", new Date(now.getTime() + 30_000))).toMatchObject({
      id: queued.id,
      leasedBy: "worker-b",
      attempts: 2,
    });
  });
});
