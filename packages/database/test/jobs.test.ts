import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "../src/client";
import { heartbeatWorker, leaseNextJob } from "../src/jobs";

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
    const callerTime = new Date("1900-01-01T00:00:00.000Z");
    const organization = await db.organization.create({
      data: { name: "Lease test", receiverAddress: "0x0000000000000000000000000000000000000001" },
    });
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
        availableAt: new Date("2000-01-01T00:00:00.000Z"),
      },
    });

    const workerA = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
    const workerB = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
    const leases = await Promise.all([
      leaseNextJob(workerA, "worker-a", callerTime),
      leaseNextJob(workerB, "worker-b", callerTime),
    ]).finally(() => Promise.all([workerA.$disconnect(), workerB.$disconnect()]));

    expect(leases.filter((lease) => lease?.id === queued.id)).toHaveLength(1);
    expect(leases.filter((lease) => lease === null)).toHaveLength(1);
  });

  it("uses PostgreSQL time for active and expired lease safety despite caller clock skew", async () => {
    const organization = await db.organization.create({
      data: { name: "Reclaim test", receiverAddress: "0x0000000000000000000000000000000000000001" },
    });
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
        availableAt: new Date("2000-01-01T00:00:00.000Z"),
        leasedBy: "worker-a",
      },
    });

    await db.$executeRaw`UPDATE "VerificationJob" SET "leaseExpiresAt" = CURRENT_TIMESTAMP + INTERVAL '5 minutes' WHERE id = ${queued.id}`;
    expect(await leaseNextJob(db, "worker-b", new Date("2100-01-01T00:00:00.000Z"))).toBeNull();

    await db.$executeRaw`UPDATE "VerificationJob" SET "leaseExpiresAt" = CURRENT_TIMESTAMP - INTERVAL '1 second' WHERE id = ${queued.id}`;
    const [before] = await db.$queryRaw<Array<{ now: Date }>>`SELECT CURRENT_TIMESTAMP AS now`;
    const reclaimed = await leaseNextJob(db, "worker-b", new Date("1900-01-01T00:00:00.000Z"));
    expect(reclaimed).toMatchObject({
      id: queued.id,
      leasedBy: "worker-b",
      attempts: 1,
    });
    expect(reclaimed!.leaseExpiresAt!.getTime()).toBeGreaterThanOrEqual(before!.now.getTime() + 29_000);
  });

  it("releases submitted jobs for confirmation without consuming proof attempts", async () => {
    const organization = await db.organization.create({ data: { name: "Confirmation lease", receiverAddress: "0x0000000000000000000000000000000000000001" } });
    const invoice = await db.invoice.create({ data: { organizationId: organization.id, status: "PROOF_PENDING", token: "0xtoken", receiver: "0xreceiver", amountAtomic: 500n, expiresAt: new Date("2030-01-01") } });
    const submitted = await db.verificationJob.create({ data: { organizationId: organization.id, invoiceId: invoice.id, status: "SUBMITTED_TO_CREDITCOIN", sourceChainKey: 1n, sourceTxHash: "0xsubmitted", creditcoinTxHash: "0xcreditcoin", idempotencyKey: "confirmation", attempts: 3, availableAt: new Date("2000-01-01") } });
    const leased = await leaseNextJob(db, "worker", new Date());
    expect(leased).toMatchObject({ id: submitted.id, status: "SUBMITTED_TO_CREDITCOIN", attempts: 3, leasedBy: "worker" });
  });

  it("persists worker heartbeat without creating duplicate worker rows", async () => {
    await heartbeatWorker(db, "worker-restart", new Date("2026-08-21T01:00:00Z"));
    const heartbeat = await heartbeatWorker(db, "worker-restart", new Date("2026-08-21T01:00:15Z"));
    expect(heartbeat.heartbeatAt).toEqual(new Date("2026-08-21T01:00:15Z"));
    expect(await db.workerHeartbeat.count({ where: { workerId: "worker-restart" } })).toBe(1);
  });
});
