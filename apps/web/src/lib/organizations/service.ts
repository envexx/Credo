import { Prisma, type PrismaClient } from "@prisma/client";
import type { Hex } from "viem";
import { requireRole } from "../auth/authorize";
import { canonicalizeAddress, normalizeWalletAddress, verifyChallenge, type ChallengeContext } from "../auth/challenge";
import type { SessionPayload } from "../auth/session";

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
    const actor = requireRole(await requireCurrentMembership(tx, session), "OWNER");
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
