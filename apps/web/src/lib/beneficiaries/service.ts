import { Prisma, type PrismaClient } from "@prisma/client";
import { isAddress } from "viem";
import { requireCapability } from "../auth/authorize";

const address = (value: string) => {
  if (!isAddress(value, { strict: true })) throw new Error("Invalid beneficiary address");
  return value.toLowerCase();
};

export function listBeneficiaries(db: PrismaClient, organizationId: string) {
  return db.wallet.findMany({ where: { organizationId, counterpartyId: { not: null } }, include: { counterparty: { select: { name: true } } }, orderBy: { createdAt: "desc" } });
}

export async function addBeneficiary(db: PrismaClient, actorId: string, organizationId: string, name: string, chainKey: bigint, walletAddress: string) {
  if (!name.trim() || chainKey <= 0n) throw new Error("Invalid beneficiary");
  const normalized = address(walletAddress);
  try {
    return await db.$transaction(async (tx) => {
      const actor = requireCapability(await tx.member.findFirst({ where: { id: actorId, organizationId } }), "MANAGE_ADDRESS_BOOK");
      const counterparty = await tx.counterparty.create({ data: { organizationId, name: name.trim(), wallets: { create: { chainKey, address: normalized } } }, include: { wallets: true } });
      await tx.auditLog.create({ data: { organizationId, actorMemberId: actor.id, action: "BENEFICIARY_ADDED", nextValue: JSON.stringify({ name: counterparty.name, chainKey: chainKey.toString(), address: normalized }) } });
      return { ...counterparty.wallets[0]!, counterparty: { name: counterparty.name } };
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new Error("Beneficiary already exists");
    throw error;
  }
}

export function verifyBeneficiary(db: PrismaClient, actorId: string, organizationId: string, walletId: string) {
  return db.$transaction(async (tx) => {
    const actor = requireCapability(await tx.member.findFirst({ where: { id: actorId, organizationId } }), "APPROVE_PAYMENTS");
    const wallet = await tx.wallet.findFirst({ where: { id: walletId, organizationId } });
    if (!wallet) throw new Error("Beneficiary not found");
    if (wallet.verifiedAt) return wallet;
    const verified = await tx.wallet.update({ where: { id: wallet.id }, data: { verifiedAt: new Date(), verifiedByMemberId: actor.id } });
    await tx.auditLog.create({ data: { organizationId, actorMemberId: actor.id, action: "BENEFICIARY_VERIFIED", nextValue: wallet.id } });
    return verified;
  });
}
