import { randomUUID } from "node:crypto";
import { Prisma, type Invoice, type PrismaClient, type VerificationJob } from "@prisma/client";
import { isAddress, keccak256, stringToHex, type Hex } from "viem";

export type CreateInvoiceCommand = Readonly<{
  organizationId: string;
  counterpartyId?: string | null;
  token: string;
  receiver: string;
  amountAtomic: bigint;
  expiresAt: Date;
}>;

export type InvoiceRelayer = {
  registerInvoice(invoice: Invoice): Promise<Hex>;
  waitForReceipt(txHash: Hex): Promise<"success" | "reverted">;
};

const address = (value: string) => {
  if (!isAddress(value, { strict: true })) throw new Error("Invalid EVM address");
  return value.toLowerCase();
};

const sameInvoice = (invoice: Invoice, command: CreateInvoiceCommand) =>
  invoice.counterpartyId === (command.counterpartyId ?? null) &&
  invoice.token === address(command.token) &&
  invoice.receiver === address(command.receiver) &&
  invoice.amountAtomic === command.amountAtomic &&
  invoice.expiresAt.getTime() === command.expiresAt.getTime();

function validCommand(command: CreateInvoiceCommand, now: Date) {
  if (!command.organizationId || command.amountAtomic <= 0n) throw new Error("Invalid invoice amount");
  if (Number.isNaN(command.expiresAt.getTime()) || command.expiresAt <= now) throw new Error("Invalid invoice expiry");
  return { ...command, token: address(command.token), receiver: address(command.receiver) };
}

export async function createInvoice(
  db: PrismaClient,
  rawCommand: CreateInvoiceCommand,
  idempotencyKey: string,
  now = new Date(),
) {
  if (!idempotencyKey) throw new Error("Idempotency key is required");
  const command = validCommand(rawCommand, now);
  const where = { organizationId_idempotencyKey: { organizationId: command.organizationId, idempotencyKey } };
  const existing = await db.invoice.findUnique({ where });
  if (existing) {
    if (!sameInvoice(existing, command)) throw new Error("Idempotency key conflict");
    return existing;
  }

  const id = randomUUID();
  try {
    return await db.invoice.create({
      data: { ...command, id, onchainId: keccak256(stringToHex(id)), idempotencyKey },
    });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    const raced = await db.invoice.findUnique({ where });
    if (!raced || !sameInvoice(raced, command)) throw new Error("Idempotency key conflict");
    return raced;
  }
}

export async function publishInvoice(
  db: PrismaClient,
  relayer: InvoiceRelayer,
  organizationId: string,
  invoiceId: string,
) {
  const invoice = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${invoiceId}, 0))`;
    const current = await tx.invoice.findFirst({ where: { id: invoiceId, organizationId } });
    if (!current) throw new Error("Invoice not found");
    if (current.status === "OPEN") return current;
    if (current.status !== "DRAFT") throw new Error("Invoice cannot be published");
    if (current.expiresAt <= new Date()) throw new Error("Invoice expired");
    if (!current.onchainId) throw new Error("Invoice has no onchain identity");
    if (current.registrationTxHash) return current;
    const registrationTxHash = await relayer.registerInvoice(current);
    return tx.invoice.update({ where: { id: current.id }, data: { registrationTxHash: registrationTxHash.toLowerCase() } });
  });

  if (invoice.status === "OPEN") return invoice;
  const status = await relayer.waitForReceipt(invoice.registrationTxHash as Hex);
  if (status !== "success") throw new Error("Invoice registration reverted");
  const opened = await db.invoice.updateMany({
    where: { id: invoice.id, organizationId, status: "DRAFT", registrationTxHash: invoice.registrationTxHash },
    data: { status: "OPEN" },
  });
  const current = await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } });
  if (opened.count !== 1 && current.status !== "OPEN") throw new Error("Invoice publication changed concurrently");
  return current;
}

const TX_HASH = /^0x[0-9a-fA-F]{64}$/;

export async function submitInvoicePayment(
  db: PrismaClient,
  organizationId: string,
  invoiceId: string,
  sourceChainKey: bigint,
  sourceTxHash: string,
  idempotencyKey: string,
): Promise<VerificationJob> {
  if (!idempotencyKey || sourceChainKey <= 0n || !TX_HASH.test(sourceTxHash)) throw new Error("Invalid payment submission");
  const txHash = sourceTxHash.toLowerCase();
  try {
    return await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Invoice" WHERE id = ${invoiceId} AND "organizationId" = ${organizationId} FOR UPDATE`;
      const invoice = await tx.invoice.findFirst({ where: { id: invoiceId, organizationId } });
      if (!invoice) throw new Error("Invoice not found");
      if (invoice.status !== "OPEN" && invoice.status !== "PROOF_PENDING") throw new Error("Invoice cannot accept payment");

      const byKey = await tx.verificationJob.findUnique({
        where: { organizationId_idempotencyKey: { organizationId, idempotencyKey } },
      });
      if (byKey) {
        if (byKey.invoiceId !== invoiceId || byKey.sourceChainKey !== sourceChainKey || byKey.sourceTxHash !== txHash) {
          throw new Error("Idempotency key conflict");
        }
        return byKey;
      }
      const byTransaction = await tx.verificationJob.findUnique({
        where: { sourceChainKey_sourceTxHash: { sourceChainKey, sourceTxHash: txHash } },
      });
      if (byTransaction) {
        if (byTransaction.organizationId !== organizationId || byTransaction.invoiceId !== invoiceId) {
          throw new Error("Source transaction already submitted");
        }
        return byTransaction;
      }

      const job = await tx.verificationJob.create({
        data: { organizationId, invoiceId, sourceChainKey, sourceTxHash: txHash, idempotencyKey },
      });
      if (invoice.status === "OPEN") await tx.invoice.update({ where: { id: invoice.id }, data: { status: "PROOF_PENDING" } });
      return job;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new Error("Source transaction already submitted");
    }
    throw error;
  }
}
