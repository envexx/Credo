import { balancedJournal, nonNegativeAtomic, reconcileTransfer } from "@proofpay/domain";
import { Prisma, type LedgerAccountType, type PrismaClient, type Settlement } from "@prisma/client";

export type FinalizedSettlementEvent = Readonly<{
  obligationKind: "INVOICE" | "PAY_RUN";
  obligationId: string;
  replayKey: string;
  sourceChainKey: bigint;
  sourceBlockHeight: bigint;
  sourceTransactionIndex: bigint;
  sourceTxHash: string;
  sourceLogIndex: number;
  creditcoinTxHash: string;
  creditcoinLogIndex: number;
  token: string;
  sender: string;
  receiver: string;
  settledAmountAtomic: bigint;
  excessAmountAtomic: bigint;
  finalizedAt: Date;
}>;

function normalizedEvent(event: FinalizedSettlementEvent): FinalizedSettlementEvent {
  nonNegativeAtomic(event.settledAmountAtomic);
  nonNegativeAtomic(event.excessAmountAtomic);
  if (event.settledAmountAtomic === 0n) throw new Error("Settlement amount must be positive");
  if (event.sourceChainKey <= 0n || event.sourceBlockHeight < 0n || event.sourceTransactionIndex < 0n) {
    throw new Error("Source identity must be non-negative");
  }
  if (!Number.isSafeInteger(event.sourceLogIndex) || event.sourceLogIndex < 0) throw new Error("Invalid source log index");
  if (!Number.isSafeInteger(event.creditcoinLogIndex) || event.creditcoinLogIndex < 0) {
    throw new Error("Invalid Creditcoin log index");
  }
  if (Number.isNaN(event.finalizedAt.getTime())) throw new Error("Finalized time must be valid");

  for (const value of [
    event.obligationId,
    event.replayKey,
    event.sourceTxHash,
    event.creditcoinTxHash,
    event.token,
    event.sender,
    event.receiver,
  ]) {
    if (!value) throw new Error("Settlement identity fields are required");
  }

  return {
    ...event,
    replayKey: event.replayKey.toLowerCase(),
    sourceTxHash: event.sourceTxHash.toLowerCase(),
    creditcoinTxHash: event.creditcoinTxHash.toLowerCase(),
    token: event.token.toLowerCase(),
    sender: event.sender.toLowerCase(),
    receiver: event.receiver.toLowerCase(),
  };
}

function isExactDuplicate(settlement: Settlement, event: FinalizedSettlementEvent): boolean {
  return (
    settlement.obligationKind === event.obligationKind &&
    settlement.obligationId === event.obligationId &&
    settlement.replayKey === event.replayKey &&
    settlement.sourceChainKey === event.sourceChainKey &&
    settlement.sourceBlockHeight === event.sourceBlockHeight &&
    settlement.sourceTransactionIndex === event.sourceTransactionIndex &&
    settlement.sourceTxHash === event.sourceTxHash &&
    settlement.sourceLogIndex === event.sourceLogIndex &&
    settlement.creditcoinTxHash === event.creditcoinTxHash &&
    settlement.creditcoinLogIndex === event.creditcoinLogIndex &&
    settlement.token === event.token &&
    settlement.sender === event.sender &&
    settlement.receiver === event.receiver &&
    settlement.amountAtomic === event.settledAmountAtomic &&
    settlement.excessAmountAtomic === event.excessAmountAtomic &&
    settlement.finalizedAt.getTime() === event.finalizedAt.getTime()
  );
}

const settlementIdentityWhere = (event: FinalizedSettlementEvent): Prisma.SettlementWhereInput => ({
  OR: [
    { replayKey: event.replayKey },
    {
      sourceChainKey: event.sourceChainKey,
      sourceTxHash: event.sourceTxHash,
      sourceLogIndex: event.sourceLogIndex,
    },
    {
      sourceChainKey: event.sourceChainKey,
      sourceBlockHeight: event.sourceBlockHeight,
      sourceTransactionIndex: event.sourceTransactionIndex,
    },
    {
      creditcoinTxHash: event.creditcoinTxHash,
      creditcoinLogIndex: event.creditcoinLogIndex,
    },
  ],
});

function existingResult(existing: readonly Settlement[], event: FinalizedSettlementEvent): Settlement | null {
  if (existing.length === 0) return null;
  if (existing.length === 1 && isExactDuplicate(existing[0]!, event)) return existing[0]!;
  throw new Error("Conflicting settlement event");
}

async function createSettlement(
  tx: Prisma.TransactionClient,
  organizationId: string,
  event: FinalizedSettlementEvent,
): Promise<Settlement> {
  return tx.settlement.create({
    data: {
      organizationId,
      obligationKind: event.obligationKind,
      obligationId: event.obligationId,
      invoiceId: event.obligationKind === "INVOICE" ? event.obligationId : null,
      payRunId: event.obligationKind === "PAY_RUN" ? event.obligationId : null,
      replayKey: event.replayKey,
      sourceChainKey: event.sourceChainKey,
      sourceBlockHeight: event.sourceBlockHeight,
      sourceTransactionIndex: event.sourceTransactionIndex,
      sourceTxHash: event.sourceTxHash,
      sourceLogIndex: event.sourceLogIndex,
      creditcoinTxHash: event.creditcoinTxHash,
      creditcoinLogIndex: event.creditcoinLogIndex,
      token: event.token,
      sender: event.sender,
      receiver: event.receiver,
      amountAtomic: event.settledAmountAtomic,
      excessAmountAtomic: event.excessAmountAtomic,
      finalizedAt: event.finalizedAt,
    },
  });
}

type Posting = Readonly<{
  code: string;
  name: string;
  type: LedgerAccountType;
  side: "debit" | "credit";
}>;

async function postJournal(
  tx: Prisma.TransactionClient,
  organizationId: string,
  settlement: Settlement,
  description: string,
  amountAtomic: bigint,
  postings: readonly [Posting, Posting],
) {
  const lines = [];
  for (const posting of postings) {
    const account = await tx.ledgerAccount.upsert({
      where: { organizationId_code: { organizationId, code: posting.code } },
      update: {},
      create: { organizationId, code: posting.code, name: posting.name, type: posting.type },
    });
    lines.push({ account: account.id, side: posting.side, amountAtomic });
  }

  await tx.journalEntry.create({
    data: {
      organizationId,
      settlementId: settlement.id,
      description,
      postedAt: settlement.finalizedAt,
      lines: {
        create: balancedJournal(lines).map((line) => ({
          accountId: line.account,
          side: line.side === "debit" ? "DEBIT" : "CREDIT",
          amountAtomic: line.amountAtomic,
        })),
      },
    },
  });
}

export async function applySettlementEvent(
  db: PrismaClient,
  rawEvent: FinalizedSettlementEvent,
): Promise<Settlement> {
  const event = normalizedEvent(rawEvent);

  try {
    return await db.$transaction(async (tx) => {
      const existing = existingResult(await tx.settlement.findMany({ where: settlementIdentityWhere(event) }), event);
      if (existing) return existing;

      if (event.obligationKind === "INVOICE") {
        await tx.$queryRaw`SELECT id FROM "Invoice" WHERE id = ${event.obligationId} FOR UPDATE`;
        const duplicate = existingResult(
          await tx.settlement.findMany({ where: settlementIdentityWhere(event) }),
          event,
        );
        if (duplicate) return duplicate;
        const invoice = await tx.invoice.findUniqueOrThrow({ where: { id: event.obligationId } });
        if (invoice.status !== "OPEN" && invoice.status !== "PROOF_PENDING") {
          throw new Error("Invoice cannot be settled");
        }

        const reconciliation = reconcileTransfer(
          { token: invoice.token, receiver: invoice.receiver, amountAtomic: invoice.amountAtomic },
          {
            token: event.token,
            receiver: event.receiver,
            amountAtomic: event.settledAmountAtomic + event.excessAmountAtomic,
          },
        );
        if (reconciliation.kind === "exception") throw new Error(`Settlement mismatch: ${reconciliation.code}`);
        if (
          event.settledAmountAtomic !== reconciliation.settledAtomic ||
          event.excessAmountAtomic !== reconciliation.excessAtomic
        ) {
          throw new Error("Settlement amount decomposition is invalid");
        }

        const settlement = await createSettlement(tx, invoice.organizationId, event);
        await postJournal(
          tx,
          invoice.organizationId,
          settlement,
          `Invoice ${invoice.id} settlement`,
          invoice.amountAtomic,
          [
            { code: "STABLECOIN_CLEARING", name: "Stablecoin Receivable Clearing", type: "ASSET", side: "debit" },
            { code: "ACCOUNTS_RECEIVABLE", name: "Accounts Receivable", type: "ASSET", side: "credit" },
          ],
        );
        const updated = await tx.invoice.updateMany({
          where: { id: invoice.id, status: { in: ["OPEN", "PROOF_PENDING"] } },
          data: { status: "SETTLED" },
        });
        if (updated.count !== 1) throw new Error("Invoice cannot be settled");
        if (event.excessAmountAtomic > 0n) {
          await tx.reconciliationException.create({
            data: {
              organizationId: invoice.organizationId,
              invoiceId: invoice.id,
              settlementId: settlement.id,
              code: "OVERPAID",
              differenceAtomic: event.excessAmountAtomic,
            },
          });
        }
        return settlement;
      }

      await tx.$queryRaw`SELECT id FROM "PayRun" WHERE id = ${event.obligationId} FOR UPDATE`;
      const duplicate = existingResult(await tx.settlement.findMany({ where: settlementIdentityWhere(event) }), event);
      if (duplicate) return duplicate;
      const payRun = await tx.payRun.findUniqueOrThrow({
        where: { id: event.obligationId },
        include: { items: true },
      });
      if (payRun.status !== "APPROVED" && payRun.status !== "PROOF_PENDING") {
        throw new Error("Pay run cannot be settled");
      }
      if (event.token !== payRun.token.toLowerCase()) throw new Error("Settlement mismatch: WRONG_TOKEN");
      if (event.receiver !== "0x0000000000000000000000000000000000000000") {
        throw new Error("Settlement mismatch: WRONG_RECEIVER");
      }
      if (event.settledAmountAtomic !== payRun.totalAmountAtomic || event.excessAmountAtomic !== 0n) {
        throw new Error("Settlement mismatch: WRONG_AMOUNT");
      }
      if (
        payRun.items.length === 0 ||
        payRun.items.some((item) => item.status !== "UNPAID") ||
        payRun.items.reduce((total, item) => total + item.amountAtomic, 0n) !== payRun.totalAmountAtomic
      ) {
        throw new Error("Settlement mismatch: INCOMPLETE_PAY_RUN");
      }

      const settlement = await createSettlement(tx, payRun.organizationId, event);
      await postJournal(
        tx,
        payRun.organizationId,
        settlement,
        `Pay run ${payRun.id} settlement`,
        payRun.totalAmountAtomic,
        [
          { code: "PAYROLL_EXPENSE", name: "Payroll Expense", type: "EXPENSE", side: "debit" },
          { code: "STABLECOIN_TREASURY", name: "Stablecoin Treasury", type: "ASSET", side: "credit" },
        ],
      );
      const updated = await tx.payRun.updateMany({
        where: { id: payRun.id, status: { in: ["APPROVED", "PROOF_PENDING"] } },
        data: { status: "SETTLED" },
      });
      if (updated.count !== 1) throw new Error("Pay run cannot be settled");
      const settledItems = await tx.payItem.updateMany({
        where: { payRunId: payRun.id, status: "UNPAID" },
        data: { status: "SETTLED" },
      });
      if (settledItems.count !== payRun.items.length) throw new Error("Settlement mismatch: INCOMPLETE_PAY_RUN");
      return settlement;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = existingResult(await db.settlement.findMany({ where: settlementIdentityWhere(event) }), event);
      if (existing) return existing;
    }
    throw error;
  }
}
