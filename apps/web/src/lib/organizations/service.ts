import { Prisma, type PrismaClient } from "@prisma/client";
import type { Hex } from "viem";
import { requireCapability } from "../auth/authorize";
import { canonicalizeAddress, normalizeWalletAddress, verifyChallenge, type ChallengeContext } from "../auth/challenge";
import type { SessionPayload } from "../auth/session";
import { SESSION_ROLES, type SessionRole } from "../auth/session";

const membership = { organization: true } as const;

export async function ensureOrganizationForWallet(db: PrismaClient, address: string) {
  const wallet = normalizeWalletAddress(address);
  const existing = await db.member.findUnique({
    where: { walletAddressKey: wallet.walletAddressKey },
    include: membership,
  });
  if (existing) return existing;

  try {
    return await db.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: { name: "My Organization", receiverAddress: wallet.walletAddressKey },
      });
      const member = await tx.member.create({
        data: { organizationId: organization.id, ...wallet, role: "OWNER" },
      });
      await tx.auditLog.create({
        data: {
          organizationId: organization.id,
          actorMemberId: member.id,
          action: "ORGANIZATION_CREATED",
          nextValue: wallet.walletAddressKey,
        },
      });
      return { ...member, organization };
    });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    const winner = await db.member.findUnique({
      where: { walletAddressKey: wallet.walletAddressKey },
      include: membership,
    });
    if (!winner) throw error;
    return winner;
  }
}

type MembershipDatabase = Pick<Prisma.TransactionClient, "member">;

export async function requireCurrentMembership(db: MembershipDatabase, session: SessionPayload) {
  const wallet = normalizeWalletAddress(session.walletAddress);
  const current = await db.member.findFirst({
    where: {
      id: session.memberId,
      organizationId: session.organizationId,
      sessionVersion: session.sessionVersion,
      ...wallet,
    },
    include: membership,
  });
  if (!current) throw new Error("Unauthorized");
  return current;
}

export async function listMembers(db: PrismaClient, organizationId: string) {
  return db.member.findMany({ where: { organizationId }, orderBy: { createdAt: "asc" }, select: { id: true, walletAddress: true, role: true, createdAt: true } });
}

export async function updatePaymentPolicy(db: PrismaClient, actorId: string, organizationId: string, approvalQuorum: number, maxPayRunAmountAtomic: bigint | null) {
  if (!Number.isInteger(approvalQuorum) || approvalQuorum < 1 || approvalQuorum > 10 || (maxPayRunAmountAtomic !== null && maxPayRunAmountAtomic <= 0n)) throw new Error("Invalid payment policy");
  return db.$transaction(async (tx) => {
    const actor = requireCapability(await tx.member.findFirst({ where: { id: actorId, organizationId } }), "MANAGE_ORGANIZATION");
    const previous = await tx.organization.findUniqueOrThrow({ where: { id: organizationId } });
    if (await tx.member.count({ where: { organizationId, role: { in: ["OWNER", "APPROVER"] } } }) < approvalQuorum) throw new Error("Approval quorum requires more approvers");
    const organization = await tx.organization.update({ where: { id: organizationId }, data: { approvalQuorum, maxPayRunAmountAtomic } });
    await tx.auditLog.create({ data: {
      organizationId, actorMemberId: actor.id, action: "PAYMENT_POLICY_CHANGED",
      previousValue: JSON.stringify({ approvalQuorum: previous.approvalQuorum, maxPayRunAmountAtomic: previous.maxPayRunAmountAtomic?.toString() ?? null }),
      nextValue: JSON.stringify({ approvalQuorum, maxPayRunAmountAtomic: maxPayRunAmountAtomic?.toString() ?? null }),
    } });
    return organization;
  });
}

export async function addMember(db: PrismaClient, actorId: string, organizationId: string, address: string, role: SessionRole) {
  if (!SESSION_ROLES.includes(role)) throw new Error("Invalid member role");
  const wallet = normalizeWalletAddress(address);
  try {
    return await db.$transaction(async (tx) => {
      const actor = requireCapability(await tx.member.findFirst({ where: { id: actorId, organizationId } }), "MANAGE_ORGANIZATION");
      const member = await tx.member.create({ data: { organizationId, ...wallet, role } });
      await tx.auditLog.create({ data: { organizationId, actorMemberId: actor.id, action: "MEMBER_ADDED", nextValue: `${member.walletAddressKey}:${role}` } });
      return member;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new Error("Member already belongs to a workspace");
    throw error;
  }
}

export async function changeMemberRole(db: PrismaClient, actorId: string, organizationId: string, memberId: string, role: SessionRole) {
  if (!SESSION_ROLES.includes(role)) throw new Error("Invalid member role");
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${organizationId}, 0))`;
    const actor = requireCapability(await tx.member.findFirst({ where: { id: actorId, organizationId } }), "MANAGE_ORGANIZATION");
    const member = await tx.member.findFirst({ where: { id: memberId, organizationId } });
    if (!member) throw new Error("Member not found");
    if (member.role === role) return member;
    if (member.role === "OWNER" && role !== "OWNER" && await tx.member.count({ where: { organizationId, role: "OWNER" } }) <= 1) throw new Error("Organization must keep an owner");
    if (["OWNER", "APPROVER"].includes(member.role) && !["OWNER", "APPROVER"].includes(role)) {
      const [approvers, organization] = await Promise.all([tx.member.count({ where: { organizationId, role: { in: ["OWNER", "APPROVER"] } } }), tx.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { approvalQuorum: true } })]);
      if (approvers - 1 < organization.approvalQuorum) throw new Error("Approval quorum requires more approvers");
    }
    const updated = await tx.member.update({ where: { id: member.id }, data: { role, sessionVersion: { increment: 1 } } });
    await tx.auditLog.create({ data: { organizationId, actorMemberId: actor.id, action: "MEMBER_ROLE_CHANGED", previousValue: `${member.walletAddressKey}:${member.role}`, nextValue: `${member.walletAddressKey}:${role}` } });
    return updated;
  });
}

export type ReceiverWalletChange = {
  receiverAddress: string;
  message: string;
  signature: Hex;
};

export async function changeReceiverWallet(
  db: PrismaClient,
  context: ChallengeContext,
  session: SessionPayload,
  input: ReceiverWalletChange,
  now = new Date(),
) {
  const receiverAddress = canonicalizeAddress(input.receiverAddress).toLowerCase();

  return db.$transaction(async (tx) => {
    const actor = requireCapability(await requireCurrentMembership(tx, session), "MANAGE_ORGANIZATION");
    const previousValue = actor.organization.receiverAddress;
    if (receiverAddress === previousValue) throw new Error("Receiver wallet unchanged");

    await verifyChallenge(
      tx,
      context,
      {
        address: actor.walletAddress,
        message: input.message,
        nextReceiver: receiverAddress,
        purpose: "CHANGE_RECEIVER_WALLET",
        signature: input.signature,
      },
      now,
    );

    const updated = await tx.organization.updateMany({
      where: { id: actor.organizationId, receiverAddress: previousValue },
      data: { receiverAddress },
    });
    if (updated.count !== 1) throw new Error("Receiver wallet changed concurrently");

    await tx.auditLog.create({
      data: {
        organizationId: actor.organizationId,
        actorMemberId: actor.id,
        action: "RECEIVER_WALLET_CHANGED",
        previousValue,
        nextValue: receiverAddress,
        createdAt: now,
      },
    });
    return tx.organization.findUniqueOrThrow({ where: { id: actor.organizationId } });
  });
}
