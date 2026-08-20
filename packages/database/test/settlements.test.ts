import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "../src/client";
import { applySettlementEvent, type FinalizedSettlementEvent } from "../src/settlements";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/proofpay_test?schema=public";
const db = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
const RECEIVER = "0x0000000000000000000000000000000000000001";

async function cleanDatabase() {
  const [database] = await db.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`;
  if (database?.name !== "proofpay_test") throw new Error("Refusing to clean a non-test database");
  await db.$executeRawUnsafe(
    'TRUNCATE TABLE "JournalLine", "JournalEntry", "ReconciliationException", "Settlement", "VerificationJob", "PayItem", "PayRun", "Invoice", "Wallet", "Counterparty", "Report", "LedgerAccount", "Organization" CASCADE',
  );
}

const invoiceEvent = (
  obligationId: string,
  overrides: Partial<FinalizedSettlementEvent> = {},
): FinalizedSettlementEvent => ({
  obligationKind: "INVOICE",
  obligationId,
  replayKey: "0xReplay1",
  sourceChainKey: 1n,
  sourceBlockHeight: 100n,
  sourceTransactionIndex: 2n,
  sourceTxHash: "0xSource1",
  sourceLogIndex: 0,
  creditcoinTxHash: "0xCreditcoin1",
  creditcoinLogIndex: 3,
  token: "0xtoken",
  sender: "0xSender",
  receiver: "0xreceiver",
  settledAmountAtomic: 500n,
  excessAmountAtomic: 0n,
  finalizedAt: new Date("2026-08-20T00:00:00.000Z"),
  ...overrides,
});

async function createInvoice(status: "OPEN" | "PROOF_PENDING" = "PROOF_PENDING") {
  const organization = await db.organization.create({
    data: { name: "Invoice settlement", receiverAddress: RECEIVER },
  });
  const invoice = await db.invoice.create({
    data: {
      organizationId: organization.id,
      status: "OPEN",
      token: "0xToken",
      receiver: "0xReceiver",
      amountAtomic: 500n,
      expiresAt: new Date("2030-01-01T00:00:00.000Z"),
    },
  });
  return status === "OPEN" ? invoice : db.invoice.update({ where: { id: invoice.id }, data: { status } });
}

async function createPayRun(status: "APPROVED" | "PROOF_PENDING" = "PROOF_PENDING") {
  const organization = await db.organization.create({
    data: { name: "Payroll settlement", receiverAddress: RECEIVER },
  });
  const payRun = await db.payRun.create({
    data: {
      organizationId: organization.id,
      token: "0xToken",
      totalAmountAtomic: 300n,
      expiresAt: new Date("2030-01-01T00:00:00.000Z"),
      items: {
        create: [
          { receiver: "0xAlice", amountAtomic: 100n, position: 0 },
          { receiver: "0xBob", amountAtomic: 200n, position: 1 },
        ],
      },
    },
  });
  const approved = await db.payRun.update({ where: { id: payRun.id }, data: { status: "APPROVED" } });
  return status === "APPROVED" ? approved : db.payRun.update({ where: { id: payRun.id }, data: { status } });
}

const delay = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitForDatabaseWait(client: PrismaClient, pid: number, waitEvents: string | readonly string[]) {
  const expected = typeof waitEvents === "string" ? [waitEvents] : waitEvents;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const [activity] = await client.$queryRaw<Array<{ waitEvent: string | null }>>`
      SELECT wait_event AS "waitEvent"
      FROM pg_stat_activity
      WHERE pid = ${pid}
    `;
    if (activity?.waitEvent && expected.includes(activity.waitEvent)) return true;
    await delay(10);
  }
  return false;
}

describe("applySettlementEvent", () => {
  beforeAll(cleanDatabase);
  beforeEach(cleanDatabase);
  afterAll(() => db.$disconnect());

  it("atomically settles an invoice and posts one balanced journal from a finalized event", async () => {
    const invoice = await createInvoice();
    const settlement = await applySettlementEvent(db, invoiceEvent(invoice.id));

    const journal = await db.journalEntry.findUniqueOrThrow({
      where: { settlementId: settlement.id },
      include: { lines: { include: { account: true } } },
    });
    expect(await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).toMatchObject({ status: "SETTLED" });
    expect(journal.lines.map((line) => [line.account.code, line.side, line.amountAtomic])).toEqual(
      expect.arrayContaining([
        ["STABLECOIN_CLEARING", "DEBIT", 500n],
        ["ACCOUNTS_RECEIVABLE", "CREDIT", 500n],
      ]),
    );
    expect(journal.lines).toHaveLength(2);
    expect(await db.settlement.count()).toBe(1);
    expect(await db.journalEntry.count()).toBe(1);
  });

  it("rejects a finalized event for an OPEN invoice without financial rows", async () => {
    const invoice = await createInvoice("OPEN");

    await expect(applySettlementEvent(db, invoiceEvent(invoice.id))).rejects.toThrow("Invoice cannot be settled");

    expect(await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).toMatchObject({ status: "OPEN" });
    expect(await db.settlement.count()).toBe(0);
    expect(await db.journalEntry.count()).toBe(0);
    expect(await db.journalLine.count()).toBe(0);
    expect(await db.reconciliationException.count()).toBe(0);
  });

  it("returns the same result for an exact replay without duplicating financial rows", async () => {
    const invoice = await createInvoice();
    const event = invoiceEvent(invoice.id);

    const first = await applySettlementEvent(db, event);
    const duplicate = await applySettlementEvent(db, event);

    expect(duplicate).toEqual(first);
    expect(await db.settlement.count()).toBe(1);
    expect(await db.journalEntry.count()).toBe(1);
    expect(await db.journalLine.count()).toBe(2);
  });

  it("converges concurrent delivery of one exact event on one result", async () => {
    const invoice = await createInvoice();
    const event = invoiceEvent(invoice.id);
    const blocker = new PrismaClient({ datasourceUrl: `${TEST_DATABASE_URL}&connection_limit=1` });
    const indexerA = new PrismaClient({ datasourceUrl: `${TEST_DATABASE_URL}&connection_limit=1` });
    const indexerB = new PrismaClient({ datasourceUrl: `${TEST_DATABASE_URL}&connection_limit=1` });
    let releaseBlocker!: () => void;
    let blockerReady!: () => void;
    const release = new Promise<void>((resolve) => (releaseBlocker = resolve));
    const ready = new Promise<void>((resolve) => (blockerReady = resolve));
    const held = blocker.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Invoice" WHERE id = ${invoice.id} FOR UPDATE`;
      blockerReady();
      await release;
    });

    await ready;
    const [{ pid: pidA }] = await indexerA.$queryRaw<Array<{ pid: number }>>`SELECT pg_backend_pid() AS pid`;
    const [{ pid: pidB }] = await indexerB.$queryRaw<Array<{ pid: number }>>`SELECT pg_backend_pid() AS pid`;
    const firstDelivery = applySettlementEvent(indexerA, event);
    const secondDelivery = applySettlementEvent(indexerB, event);
    expect(await waitForDatabaseWait(db, pidA!, ["transactionid", "tuple"])).toBe(true);
    expect(await waitForDatabaseWait(db, pidB!, ["transactionid", "tuple"])).toBe(true);
    releaseBlocker();
    await held;
    const [first, second] = await Promise.all([firstDelivery, secondDelivery]).finally(() =>
      Promise.all([blocker.$disconnect(), indexerA.$disconnect(), indexerB.$disconnect()]),
    );

    expect(second.id).toBe(first.id);
    expect(await db.settlement.count()).toBe(1);
    expect(await db.journalEntry.count()).toBe(1);
  });

  it("rejects conflicting data for either an existing replay or source transaction/log identity", async () => {
    const invoice = await createInvoice();
    const event = invoiceEvent(invoice.id);
    await applySettlementEvent(db, event);

    await expect(
      applySettlementEvent(db, { ...event, creditcoinTxHash: "0xDifferentCreditcoin" }),
    ).rejects.toThrow("Conflicting settlement event");
    await expect(
      applySettlementEvent(db, {
        ...event,
        replayKey: "0xDifferentReplay",
        creditcoinTxHash: "0xDifferentCreditcoin",
      }),
    ).rejects.toThrow("Conflicting settlement event");
    expect(await db.settlement.count()).toBe(1);
    expect(await db.journalEntry.count()).toBe(1);
  });

  it("rejects a second obligation using the same derived replay identity", async () => {
    const firstInvoice = await createInvoice();
    await applySettlementEvent(db, invoiceEvent(firstInvoice.id));
    const secondInvoice = await createInvoice();

    await expect(
      applySettlementEvent(
        db,
        invoiceEvent(secondInvoice.id, {
          replayKey: "0xDifferentReplay",
          sourceTxHash: "0xDifferentSource",
          creditcoinTxHash: "0xDifferentCreditcoin",
        }),
      ),
    ).rejects.toThrow("Conflicting settlement event");
    expect(await db.settlement.count()).toBe(1);
  });

  it.each([
    ["underpayment", { settledAmountAtomic: 499n }, "UNDERPAID"],
    ["wrong token", { token: "0xWrong" }, "WRONG_TOKEN"],
    ["wrong receiver", { receiver: "0xWrong" }, "WRONG_RECEIVER"],
  ] as const)("does not post a finalized event with %s", async (_case, overrides, code) => {
    const invoice = await createInvoice();

    await expect(applySettlementEvent(db, invoiceEvent(invoice.id, overrides))).rejects.toThrow(code);

    expect(await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).toMatchObject({
      status: "PROOF_PENDING",
    });
    expect(await db.settlement.count()).toBe(0);
    expect(await db.journalEntry.count()).toBe(0);
  });

  it("records overpayment as an exception without increasing invoice revenue", async () => {
    const invoice = await createInvoice();

    const settlement = await applySettlementEvent(
      db,
      invoiceEvent(invoice.id, { excessAmountAtomic: 25n }),
    );

    expect(settlement).toMatchObject({ amountAtomic: 500n, excessAmountAtomic: 25n });
    expect(await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).toMatchObject({
      status: "SETTLED",
      amountAtomic: 500n,
    });
    expect(await db.reconciliationException.findUnique({ where: { settlementId: settlement.id } })).toMatchObject({
      invoiceId: invoice.id,
      code: "OVERPAID",
      differenceAtomic: 25n,
    });
    expect(
      (await db.journalLine.findMany({ where: { journalEntry: { settlementId: settlement.id } } })).map(
        (line) => line.amountAtomic,
      ),
    ).toEqual([500n, 500n]);
  });

  it("rolls back settlement and obligation state when ledger posting fails, then retries exactly once", async () => {
    const invoice = await createInvoice();
    const event = invoiceEvent(invoice.id);
    await db.$executeRawUnsafe('DROP TRIGGER IF EXISTS "proofpay_test_fail_journal" ON "JournalEntry"');
    await db.$executeRawUnsafe(`
      CREATE OR REPLACE FUNCTION proofpay_test_fail_journal() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'forced journal failure';
      END;
      $$ LANGUAGE plpgsql
    `);
    await db.$executeRawUnsafe(`
      CREATE TRIGGER "proofpay_test_fail_journal"
      BEFORE INSERT ON "JournalEntry"
      FOR EACH ROW EXECUTE FUNCTION proofpay_test_fail_journal()
    `);

    try {
      await expect(applySettlementEvent(db, event)).rejects.toThrow("forced journal failure");
    } finally {
      await db.$executeRawUnsafe('DROP TRIGGER IF EXISTS "proofpay_test_fail_journal" ON "JournalEntry"');
      await db.$executeRawUnsafe("DROP FUNCTION IF EXISTS proofpay_test_fail_journal()");
    }

    expect(await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).toMatchObject({
      status: "PROOF_PENDING",
    });
    expect(await db.settlement.count()).toBe(0);
    expect(await db.journalEntry.count()).toBe(0);
    expect(await db.ledgerAccount.count()).toBe(0);

    const settlement = await applySettlementEvent(db, event);
    expect(await db.settlement.count({ where: { id: settlement.id } })).toBe(1);
    expect(await db.journalEntry.count({ where: { settlementId: settlement.id } })).toBe(1);
  });

  it("enforces settlement immutability in PostgreSQL", async () => {
    const invoice = await createInvoice();
    const settlement = await applySettlementEvent(db, invoiceEvent(invoice.id));

    await expect(
      db.settlement.update({ where: { id: settlement.id }, data: { sender: "0xdifferent" } }),
    ).rejects.toThrow("Settlements are immutable");
  });

  it("does not overwrite an invoice terminal transition committed before settlement validation", async () => {
    const invoice = await createInvoice();
    const transitionClient = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
    const settlementClient = new PrismaClient({ datasourceUrl: `${TEST_DATABASE_URL}&connection_limit=1` });
    let releaseTransition!: () => void;
    let transitionReady!: () => void;
    const release = new Promise<void>((resolve) => (releaseTransition = resolve));
    const ready = new Promise<void>((resolve) => (transitionReady = resolve));

    const transition = transitionClient.$transaction(async (tx) => {
      await tx.invoice.update({ where: { id: invoice.id }, data: { status: "VOID" } });
      transitionReady();
      await release;
    });

    await ready;
    const [{ pid }] = await settlementClient.$queryRaw<Array<{ pid: number }>>`SELECT pg_backend_pid() AS pid`;
    const settlement = applySettlementEvent(settlementClient, invoiceEvent(invoice.id));
    const settlementReachedObligation = await waitForDatabaseWait(db, pid!, "transactionid");
    releaseTransition();
    await transition;

    expect(settlementReachedObligation).toBe(true);
    await expect(settlement).rejects.toThrow("Invoice cannot be settled");
    expect(await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).toMatchObject({ status: "VOID" });
    expect(await db.settlement.count()).toBe(0);
    expect(await db.journalEntry.count()).toBe(0);
    await Promise.all([transitionClient.$disconnect(), settlementClient.$disconnect()]);
  });

  it("does not overwrite a pay-run terminal transition committed before settlement validation", async () => {
    const payRun = await createPayRun();
    const transitionClient = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
    const settlementClient = new PrismaClient({ datasourceUrl: `${TEST_DATABASE_URL}&connection_limit=1` });
    let releaseTransition!: () => void;
    let transitionReady!: () => void;
    const release = new Promise<void>((resolve) => (releaseTransition = resolve));
    const ready = new Promise<void>((resolve) => (transitionReady = resolve));

    const transition = transitionClient.$transaction(async (tx) => {
      await tx.payRun.update({ where: { id: payRun.id }, data: { status: "FAILED" } });
      transitionReady();
      await release;
    });

    await ready;
    const [{ pid }] = await settlementClient.$queryRaw<Array<{ pid: number }>>`SELECT pg_backend_pid() AS pid`;
    const settlement = applySettlementEvent(settlementClient, {
      ...invoiceEvent(payRun.id),
      obligationKind: "PAY_RUN",
      receiver: "0x0000000000000000000000000000000000000000",
      settledAmountAtomic: 300n,
    });
    const settlementReachedObligation = await waitForDatabaseWait(db, pid!, "transactionid");
    releaseTransition();
    await transition;

    expect(settlementReachedObligation).toBe(true);
    await expect(settlement).rejects.toThrow("Pay run cannot be settled");
    expect(await db.payRun.findUniqueOrThrow({ where: { id: payRun.id } })).toMatchObject({ status: "FAILED" });
    expect(await db.payItem.findMany({ where: { payRunId: payRun.id } })).toMatchObject([
      { status: "UNPAID" },
      { status: "UNPAID" },
    ]);
    expect(await db.settlement.count()).toBe(0);
    expect(await db.journalEntry.count()).toBe(0);
    await Promise.all([transitionClient.$disconnect(), settlementClient.$disconnect()]);
  });

  it("serializes settlement against concurrent pay-item content changes", async () => {
    const payRun = await createPayRun();
    const item = await db.payItem.findFirstOrThrow({ where: { payRunId: payRun.id }, orderBy: { position: "asc" } });
    const controlClient = new PrismaClient({ datasourceUrl: `${TEST_DATABASE_URL}&connection_limit=1` });
    const settlementClient = new PrismaClient({ datasourceUrl: `${TEST_DATABASE_URL}&connection_limit=1` });
    const editingClient = new PrismaClient({ datasourceUrl: `${TEST_DATABASE_URL}&connection_limit=1` });
    let releaseBarrier!: () => void;
    let barrierReady!: () => void;
    const release = new Promise<void>((resolve) => (releaseBarrier = resolve));
    const ready = new Promise<void>((resolve) => (barrierReady = resolve));

    await db.$executeRawUnsafe('DROP TRIGGER IF EXISTS "proofpay_test_pause_journal" ON "JournalEntry"');
    await db.$executeRawUnsafe(`
      CREATE OR REPLACE FUNCTION proofpay_test_pause_journal() RETURNS trigger AS $$
      BEGIN
        PERFORM pg_advisory_xact_lock(420042);
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
    await db.$executeRawUnsafe(`
      CREATE TRIGGER "proofpay_test_pause_journal"
      BEFORE INSERT ON "JournalEntry"
      FOR EACH ROW EXECUTE FUNCTION proofpay_test_pause_journal()
    `);

    const barrier = controlClient.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(420042)::text`;
      barrierReady();
      await release;
    });
    await ready;
    const [{ pid: settlementPid }] = await settlementClient.$queryRaw<Array<{ pid: number }>>`SELECT pg_backend_pid() AS pid`;
    await editingClient.$queryRaw`SELECT pg_backend_pid()`;
    const settlement = applySettlementEvent(settlementClient, {
      ...invoiceEvent(payRun.id),
      obligationKind: "PAY_RUN",
      receiver: "0x0000000000000000000000000000000000000000",
      settledAmountAtomic: 300n,
    });
    const reachedJournalBarrier = await waitForDatabaseWait(db, settlementPid!, "advisory");
    let editFinished = false;
    const edit = editingClient.payItem
      .update({ where: { id: item.id }, data: { amountAtomic: 101n } })
      .finally(() => (editFinished = true));
    await delay(100);
    const editBlockedOnPayRun = !editFinished;

    releaseBarrier();
    const [settlementResult, editResult] = await Promise.allSettled([settlement, edit]);
    await barrier;
    await db.$executeRawUnsafe('DROP TRIGGER IF EXISTS "proofpay_test_pause_journal" ON "JournalEntry"');
    await db.$executeRawUnsafe("DROP FUNCTION IF EXISTS proofpay_test_pause_journal()");
    await Promise.all([controlClient.$disconnect(), settlementClient.$disconnect(), editingClient.$disconnect()]);

    expect(reachedJournalBarrier).toBe(true);
    expect(editBlockedOnPayRun).toBe(true);
    expect(settlementResult.status).toBe("fulfilled");
    expect(editResult).toMatchObject({ status: "rejected" });
    expect(await db.payRun.findUniqueOrThrow({ where: { id: payRun.id } })).toMatchObject({ status: "SETTLED" });
    expect(await db.payItem.findMany({ where: { payRunId: payRun.id }, orderBy: { position: "asc" } })).toMatchObject([
      { amountAtomic: 100n, status: "SETTLED" },
      { amountAtomic: 200n, status: "SETTLED" },
    ]);
    expect(await db.settlement.count()).toBe(1);
    expect(await db.journalEntry.count()).toBe(1);
  });

  it("rejects a finalized event for an APPROVED pay run without financial rows", async () => {
    const payRun = await createPayRun("APPROVED");

    await expect(
      applySettlementEvent(db, {
        ...invoiceEvent(payRun.id),
        obligationKind: "PAY_RUN",
        receiver: "0x0000000000000000000000000000000000000000",
        settledAmountAtomic: 300n,
      }),
    ).rejects.toThrow("Pay run cannot be settled");

    expect(await db.payRun.findUniqueOrThrow({ where: { id: payRun.id } })).toMatchObject({ status: "APPROVED" });
    expect(await db.payItem.findMany({ where: { payRunId: payRun.id } })).toMatchObject([
      { status: "UNPAID" },
      { status: "UNPAID" },
    ]);
    expect(await db.settlement.count()).toBe(0);
    expect(await db.journalEntry.count()).toBe(0);
    expect(await db.journalLine.count()).toBe(0);
    expect(await db.reconciliationException.count()).toBe(0);
  });

  it("settles an entire pay run and all items with one balanced payroll journal", async () => {
    const payRun = await createPayRun();

    const settlement = await applySettlementEvent(db, {
      ...invoiceEvent(payRun.id),
      obligationKind: "PAY_RUN",
      receiver: "0x0000000000000000000000000000000000000000",
      settledAmountAtomic: 300n,
    });

    expect(settlement).toMatchObject({ obligationKind: "PAY_RUN", payRunId: payRun.id, amountAtomic: 300n });
    expect(await db.payRun.findUniqueOrThrow({ where: { id: payRun.id } })).toMatchObject({ status: "SETTLED" });
    expect(await db.payItem.findMany({ where: { payRunId: payRun.id }, orderBy: { position: "asc" } })).toMatchObject([
      { status: "SETTLED" },
      { status: "SETTLED" },
    ]);
    const journal = await db.journalEntry.findUniqueOrThrow({
      where: { settlementId: settlement.id },
      include: { lines: { include: { account: true } } },
    });
    expect(journal.lines.map((line) => [line.account.code, line.side, line.amountAtomic])).toEqual(
      expect.arrayContaining([
        ["PAYROLL_EXPENSE", "DEBIT", 300n],
        ["STABLECOIN_TREASURY", "CREDIT", 300n],
      ]),
    );
    expect(journal.lines).toHaveLength(2);
  });

  it("keeps a pay run and all items unresolved for a mismatched finalized event", async () => {
    const payRun = await createPayRun();

    await expect(
      applySettlementEvent(db, {
        ...invoiceEvent(payRun.id),
        obligationKind: "PAY_RUN",
        receiver: "0x0000000000000000000000000000000000000000",
        settledAmountAtomic: 299n,
      }),
    ).rejects.toThrow("WRONG_AMOUNT");

    expect(await db.payRun.findUniqueOrThrow({ where: { id: payRun.id } })).toMatchObject({ status: "PROOF_PENDING" });
    expect(await db.payItem.findMany({ where: { payRunId: payRun.id } })).toMatchObject([
      { status: "UNPAID" },
      { status: "UNPAID" },
    ]);
    expect(await db.settlement.count()).toBe(0);
    expect(await db.journalEntry.count()).toBe(0);
  });
});
