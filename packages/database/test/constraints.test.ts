import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "../src/client";
import { applySettlementEvent, type FinalizedSettlementEvent } from "../src/settlements";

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

async function createInvoice(organizationId: string) {
  return db.invoice.create({
    data: {
      organizationId,
      status: "PROOF_PENDING",
      token: "0xtoken",
      receiver: "0xreceiver",
      amountAtomic: 500n,
      expiresAt: new Date("2030-01-01T00:00:00.000Z"),
    },
  });
}

const event = (invoiceId: string, suffix: string): FinalizedSettlementEvent => ({
  obligationKind: "INVOICE",
  obligationId: invoiceId,
  replayKey: `0xreplay${suffix}`,
  sourceChainKey: 1n,
  sourceBlockHeight: BigInt(suffix),
  sourceTransactionIndex: 0n,
  sourceTxHash: `0xsource${suffix}`,
  sourceLogIndex: 0,
  creditcoinTxHash: `0xcreditcoin${suffix}`,
  creditcoinLogIndex: 0,
  token: "0xtoken",
  sender: "0xsender",
  receiver: "0xreceiver",
  settledAmountAtomic: 500n,
  excessAmountAtomic: 0n,
  finalizedAt: new Date("2026-08-20T00:00:00.000Z"),
});

function settlementData(organizationId: string, invoiceId: string, suffix: string) {
  return {
    organizationId,
    obligationKind: "INVOICE" as const,
    obligationId: invoiceId,
    invoiceId,
    replayKey: `0xmanualreplay${suffix}`,
    sourceChainKey: 1n,
    sourceBlockHeight: BigInt(suffix),
    sourceTransactionIndex: 1n,
    sourceTxHash: `0xmanualsource${suffix}`,
    sourceLogIndex: 0,
    creditcoinTxHash: `0xmanualcreditcoin${suffix}`,
    creditcoinLogIndex: 0,
    token: "0xtoken",
    sender: "0xsender",
    receiver: "0xreceiver",
    amountAtomic: 500n,
    finalizedAt: new Date("2026-08-20T00:00:00.000Z"),
  };
}

describe("deferred ledger constraints", () => {
  beforeEach(cleanDatabase);
  afterAll(() => db.$disconnect());

  it("rejects a newly inserted journal with zero lines at the PostgreSQL constraint boundary", async () => {
    const organization = await db.organization.create({ data: { name: "Empty journal" } });
    const invoice = await createInvoice(organization.id);

    await expect(
      db.$transaction(async (tx) => {
        const settlement = await tx.settlement.create({ data: settlementData(organization.id, invoice.id, "1") });
        await tx.journalEntry.create({
          data: {
            organizationId: organization.id,
            settlementId: settlement.id,
            description: "Empty",
            postedAt: new Date("2026-08-20T00:00:00.000Z"),
          },
        });
        await tx.$executeRawUnsafe("SET CONSTRAINTS ALL IMMEDIATE");
      }),
    ).rejects.toThrow("Journal must contain at least two balanced lines");
  });

  it("rejects moving every line off the old journal at the PostgreSQL constraint boundary", async () => {
    const organization = await db.organization.create({ data: { name: "Line move" } });
    const first = await applySettlementEvent(db, event((await createInvoice(organization.id)).id, "2"));
    const second = await applySettlementEvent(db, event((await createInvoice(organization.id)).id, "3"));
    const oldJournal = await db.journalEntry.findUniqueOrThrow({ where: { settlementId: first.id } });
    const newJournal = await db.journalEntry.findUniqueOrThrow({ where: { settlementId: second.id } });

    await expect(
      db.$transaction(async (tx) => {
        await tx.journalLine.updateMany({
          where: { journalEntryId: oldJournal.id },
          data: { journalEntryId: newJournal.id },
        });
        await tx.$executeRawUnsafe("SET CONSTRAINTS ALL IMMEDIATE");
      }),
    ).rejects.toThrow("Journal must contain at least two balanced lines");
  });

  it("rejects moving a primary journal off its old settlement at the PostgreSQL constraint boundary", async () => {
    const organization = await db.organization.create({ data: { name: "Journal move" } });
    const first = await applySettlementEvent(db, event((await createInvoice(organization.id)).id, "4"));
    const oldJournal = await db.journalEntry.findUniqueOrThrow({ where: { settlementId: first.id } });
    const targetInvoice = await createInvoice(organization.id);

    await expect(
      db.$transaction(async (tx) => {
        const target = await tx.settlement.create({
          data: settlementData(organization.id, targetInvoice.id, "5"),
        });
        await tx.journalEntry.update({ where: { id: oldJournal.id }, data: { settlementId: target.id } });
        await tx.$executeRawUnsafe("SET CONSTRAINTS ALL IMMEDIATE");
      }),
    ).rejects.toThrow("Settlement requires exactly one primary journal");
  });
});

describe("organization-scoped relations", () => {
  beforeEach(cleanDatabase);

  it("rejects cross-tenant wallet and invoice counterparties", async () => {
    const [first, second] = await Promise.all([
      db.organization.create({ data: { name: "First" } }),
      db.organization.create({ data: { name: "Second" } }),
    ]);
    const counterparty = await db.counterparty.create({ data: { organizationId: second.id, name: "Second vendor" } });

    await expect(
      db.wallet.create({
        data: { organizationId: first.id, counterpartyId: counterparty.id, chainKey: 1n, address: "0xwallet" },
      }),
    ).rejects.toMatchObject({ code: "P2003" });
    await expect(
      db.invoice.create({
        data: {
          organizationId: first.id,
          counterpartyId: counterparty.id,
          token: "0xtoken",
          receiver: "0xreceiver",
          amountAtomic: 1n,
          expiresAt: new Date("2030-01-01T00:00:00.000Z"),
        },
      }),
    ).rejects.toMatchObject({ code: "P2003" });
  });

  it("rejects a cross-tenant verification job obligation", async () => {
    const [first, second] = await Promise.all([
      db.organization.create({ data: { name: "First" } }),
      db.organization.create({ data: { name: "Second" } }),
    ]);
    const invoice = await createInvoice(first.id);

    await expect(
      db.verificationJob.create({
        data: {
          organizationId: second.id,
          invoiceId: invoice.id,
          sourceChainKey: 1n,
          sourceTxHash: "0xcrossjob",
          idempotencyKey: "cross-job",
        },
      }),
    ).rejects.toMatchObject({ code: "P2003" });
  });

  it("rejects a cross-tenant settlement obligation", async () => {
    const [first, second] = await Promise.all([
      db.organization.create({ data: { name: "First" } }),
      db.organization.create({ data: { name: "Second" } }),
    ]);
    const invoice = await createInvoice(first.id);

    await expect(db.settlement.create({ data: settlementData(second.id, invoice.id, "6") })).rejects.toMatchObject({
      code: "P2003",
    });
  });

  it("rejects cross-tenant settlement journals and ledger accounts", async () => {
    const [first, second] = await Promise.all([
      db.organization.create({ data: { name: "First" } }),
      db.organization.create({ data: { name: "Second" } }),
    ]);
    const settlement = await applySettlementEvent(db, event((await createInvoice(first.id)).id, "7"));
    const journal = await db.journalEntry.findUniqueOrThrow({ where: { settlementId: settlement.id } });
    const line = await db.journalLine.findFirstOrThrow({ where: { journalEntryId: journal.id } });
    const foreignAccount = await db.ledgerAccount.create({
      data: { organizationId: second.id, code: "FOREIGN", name: "Foreign", type: "ASSET" },
    });

    await expect(
      db.journalEntry.update({ where: { id: journal.id }, data: { organizationId: second.id } }),
    ).rejects.toMatchObject({ code: "P2003" });
    await expect(
      db.journalLine.update({ where: { id: line.id }, data: { accountId: foreignAccount.id } }),
    ).rejects.toMatchObject({ code: "P2003" });
  });
});
