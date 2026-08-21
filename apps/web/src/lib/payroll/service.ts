import { randomUUID } from "node:crypto";
import { Prisma, type PayItem, type PayRun, type PrismaClient, type VerificationJob } from "@prisma/client";
import { encodeAbiParameters, isAddress, keccak256, parseAbiParameters, stringToHex, type Address, type Hex } from "viem";
import { requireCapability } from "../auth/authorize";

export type PayItemInput = Readonly<{ receiver: string; amountAtomic: bigint }>;
export type CreatePayRunCommand = Readonly<{ organizationId: string; token: string; expiresAt: Date; items: readonly PayItemInput[] }>;
export type PayRunWithItems = PayRun & { items: PayItem[] };
export type PayRunRelayer = {
  registerPayRun(payRun: PayRunWithItems): Promise<Hex>;
  waitForReceipt(txHash: Hex): Promise<"success" | "reverted">;
};

const normalizeAddress = (value: string) => {
  if (!isAddress(value, { strict: true })) throw new Error("Invalid EVM address");
  return value.toLowerCase();
};

function validCommand(command: CreatePayRunCommand, now: Date) {
  if (!command.organizationId || command.items.length < 1 || command.items.length > 50) throw new Error("Invalid pay run");
  if (Number.isNaN(command.expiresAt.getTime()) || command.expiresAt <= now) throw new Error("Invalid pay run expiry");
  const items = command.items.map((item) => {
    if (item.amountAtomic <= 0n) throw new Error("Invalid pay item amount");
    return { ...item, receiver: normalizeAddress(item.receiver) };
  });
  return { ...command, token: normalizeAddress(command.token), items };
}

export function payRunCommitment(token: string, items: readonly PayItemInput[]): Hex {
  if (!items.length) throw new Error("Invalid pay run");
  return keccak256(encodeAbiParameters(parseAbiParameters("address token, address[] recipients, uint256[] amounts"), [
    normalizeAddress(token) as Address,
    items.map((item) => normalizeAddress(item.receiver) as Address),
    items.map((item) => item.amountAtomic),
  ]));
}

const samePayRun = (payRun: PayRunWithItems, command: ReturnType<typeof validCommand>) =>
  payRun.token === command.token && payRun.expiresAt.getTime() === command.expiresAt.getTime() &&
  payRun.items.length === command.items.length && payRun.items.every((item, index) => {
    const expected = command.items[index]!;
    return item.position === index && item.receiver === expected.receiver && item.amountAtomic === expected.amountAtomic;
  });

export async function createPayRun(db: PrismaClient, raw: CreatePayRunCommand, idempotencyKey: string, now = new Date()) {
  if (!idempotencyKey) throw new Error("Idempotency key is required");
  const command = validCommand(raw, now);
  const where = { organizationId_idempotencyKey: { organizationId: command.organizationId, idempotencyKey } };
  const existing = await db.payRun.findUnique({ where, include: { items: { orderBy: { position: "asc" } } } });
  if (existing) {
    if (!samePayRun(existing, command)) throw new Error("Idempotency key conflict");
    return existing;
  }
  const id = randomUUID();
  try {
    return await db.payRun.create({
      data: {
        id, onchainId: keccak256(stringToHex(id)), idempotencyKey, organizationId: command.organizationId,
        token: command.token, expiresAt: command.expiresAt,
        totalAmountAtomic: command.items.reduce((sum, item) => sum + item.amountAtomic, 0n),
        commitment: payRunCommitment(command.token, command.items),
        items: { create: command.items.map((item, position) => ({ ...item, position })) },
      },
      include: { items: { orderBy: { position: "asc" } } },
    });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    const raced = await db.payRun.findUnique({ where, include: { items: { orderBy: { position: "asc" } } } });
    if (!raced || !samePayRun(raced, command)) throw new Error("Idempotency key conflict");
    return raced;
  }
}

export async function approvePayRun(db: PrismaClient, relayer: PayRunRelayer, organizationId: string, payRunId: string, sourceChainKey: bigint, membership: { id: string; role: unknown }) {
  requireCapability(membership, "APPROVE_PAYMENTS");
  const decision = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${payRunId}, 0))`;
    const actor = requireCapability(await tx.member.findFirst({ where: { id: membership.id, organizationId } }), "APPROVE_PAYMENTS");
    const current = await tx.payRun.findFirst({ where: { id: payRunId, organizationId }, include: { items: { orderBy: { position: "asc" } }, approvals: true } });
    if (!current) throw new Error("Pay run not found");
    const policy = await tx.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { approvalQuorum: true, maxPayRunAmountAtomic: true } });
    if (current.status === "APPROVED") return { payRun: current, ready: false };
    if (current.status !== "DRAFT") throw new Error("Pay run cannot be approved");
    if (!current.onchainId || !current.commitment || !current.items.length || current.expiresAt <= new Date()) throw new Error("Invalid pay run");
    if (policy.maxPayRunAmountAtomic !== null && current.totalAmountAtomic > policy.maxPayRunAmountAtomic) throw new Error("Pay run exceeds spending limit");
    const recipients = [...new Set(current.items.map(({ receiver }) => receiver))];
    if (await tx.wallet.count({ where: { organizationId, chainKey: sourceChainKey, address: { in: recipients }, verifiedAt: { not: null } } }) !== recipients.length) throw new Error("Pay run contains unverified beneficiaries");
    if (!current.approvals.some(({ memberId }) => memberId === actor.id)) {
      await tx.payRunApproval.create({ data: { organizationId, payRunId, memberId: actor.id } });
      await tx.auditLog.create({ data: { organizationId, actorMemberId: actor.id, action: "PAY_RUN_APPROVAL_RECORDED", nextValue: payRunId } });
      current.approvals.push({ id: "pending", organizationId, payRunId, memberId: actor.id, createdAt: new Date() });
    }
    if (current.approvals.length < policy.approvalQuorum || current.registrationTxHash) return { payRun: current, ready: false };
    const registrationTxHash = await relayer.registerPayRun(current);
    const payRun = await tx.payRun.update({ where: { id: current.id }, data: { registrationTxHash: registrationTxHash.toLowerCase() }, include: { items: { orderBy: { position: "asc" } }, approvals: true } });
    return { payRun, ready: true };
  });
  const payRun = decision.payRun;
  if (payRun.status === "APPROVED" || !decision.ready) return payRun;
  if (await relayer.waitForReceipt(payRun.registrationTxHash as Hex) !== "success") throw new Error("Pay run registration reverted");
  await db.payRun.updateMany({ where: { id: payRun.id, organizationId, status: "DRAFT", registrationTxHash: payRun.registrationTxHash }, data: { status: "APPROVED" } });
  return db.payRun.findUniqueOrThrow({ where: { id: payRun.id }, include: { items: { orderBy: { position: "asc" } }, approvals: true } });
}

export const batchPayAbi = [{ type: "function", name: "pay", stateMutability: "nonpayable", inputs: [{ name: "payRunId", type: "bytes32" }, { name: "token", type: "address" }, { name: "recipients", type: "address[]" }, { name: "amounts", type: "uint256[]" }], outputs: [] }] as const;

export function buildBatchPayRequest(payRun: PayRunWithItems, batchPayAddress: string) {
  if (payRun.status !== "APPROVED" || !payRun.onchainId || !isAddress(batchPayAddress, { strict: true })) throw new Error("Pay run is not payable");
  return { address: batchPayAddress as Address, abi: batchPayAbi, functionName: "pay" as const, args: [payRun.onchainId as Hex, payRun.token as Address, payRun.items.map((item) => item.receiver as Address), payRun.items.map((item) => item.amountAtomic)] as const };
}

const TX_HASH = /^0x[0-9a-fA-F]{64}$/;
export async function submitPayRunPayment(db: PrismaClient, organizationId: string, payRunId: string, sourceChainKey: bigint, sourceTxHash: string, idempotencyKey: string): Promise<VerificationJob> {
  if (!idempotencyKey || sourceChainKey <= 0n || !TX_HASH.test(sourceTxHash)) throw new Error("Invalid payment submission");
  const txHash = sourceTxHash.toLowerCase();
  try {
    return await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "PayRun" WHERE id = ${payRunId} AND "organizationId" = ${organizationId} FOR UPDATE`;
      const payRun = await tx.payRun.findFirst({ where: { id: payRunId, organizationId } });
      if (!payRun) throw new Error("Pay run not found");
      if (payRun.status !== "APPROVED" && payRun.status !== "PROOF_PENDING") throw new Error("Pay run cannot accept payment");
      const byKey = await tx.verificationJob.findUnique({ where: { organizationId_idempotencyKey: { organizationId, idempotencyKey } } });
      if (byKey) {
        if (byKey.payRunId !== payRunId || byKey.sourceChainKey !== sourceChainKey || byKey.sourceTxHash !== txHash) throw new Error("Idempotency key conflict");
        return byKey;
      }
      const byTransaction = await tx.verificationJob.findUnique({ where: { sourceChainKey_sourceTxHash: { sourceChainKey, sourceTxHash: txHash } } });
      if (byTransaction) {
        if (byTransaction.organizationId !== organizationId || byTransaction.payRunId !== payRunId) throw new Error("Source transaction already submitted");
        return byTransaction;
      }
      const job = await tx.verificationJob.create({ data: { organizationId, payRunId, sourceChainKey, sourceTxHash: txHash, idempotencyKey } });
      if (payRun.status === "APPROVED") await tx.payRun.update({ where: { id: payRun.id }, data: { status: "PROOF_PENDING" } });
      return job;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new Error("Source transaction already submitted");
    throw error;
  }
}
