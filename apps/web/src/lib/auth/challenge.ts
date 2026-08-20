import { randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { getAddress, verifyMessage, type Hex } from "viem";
import { createSiweMessage } from "viem/siwe";

type ChallengeDatabase = Pick<PrismaClient, "authChallenge">;

export const AUTH_CHALLENGE_PURPOSES = ["SIGN_IN", "CHANGE_RECEIVER_WALLET"] as const;
export type AuthChallengePurpose = (typeof AUTH_CHALLENGE_PURPOSES)[number];

export type ChallengeContext = {
  domain: string;
  origin: string;
  chainId: number;
};

export type ChallengeInput = {
  address: string;
  purpose: AuthChallengePurpose;
};

export type ChallengeVerification = {
  address: string;
  message: string;
  purpose: AuthChallengePurpose;
  signature: Hex;
};

const CHALLENGE_LIFETIME_MS = 5 * 60 * 1000;

export function canonicalizeAddress(address: string) {
  return getAddress(address);
}

export function normalizeWalletAddress(address: string) {
  const walletAddress = canonicalizeAddress(address);
  return { walletAddress, walletAddressKey: walletAddress.toLowerCase() };
}

function buildChallengeMessage(fields: {
  address: ReturnType<typeof canonicalizeAddress>;
  nonce: string;
  purpose: AuthChallengePurpose;
  domain: string;
  origin: string;
  chainId: number;
  issuedAt: Date;
  expiresAt: Date;
}) {
  return createSiweMessage({
    address: fields.address,
    chainId: fields.chainId,
    domain: fields.domain,
    expirationTime: fields.expiresAt,
    issuedAt: fields.issuedAt,
    nonce: fields.nonce,
    statement: `ProofPay authorization purpose: ${fields.purpose}`,
    uri: fields.origin,
    version: "1",
  });
}

export async function issueChallenge(
  db: ChallengeDatabase,
  context: ChallengeContext,
  input: ChallengeInput,
  now = new Date(),
) {
  const address = canonicalizeAddress(input.address);
  const url = new URL(context.origin);
  if (url.origin !== context.origin || url.host.toLowerCase() !== context.domain.toLowerCase()) {
    throw new Error("Challenge origin does not match domain");
  }
  if (!Number.isSafeInteger(context.chainId) || context.chainId <= 0) throw new Error("Invalid chain ID");
  if (!AUTH_CHALLENGE_PURPOSES.includes(input.purpose)) throw new Error("Invalid challenge purpose");

  const nonce = randomBytes(24).toString("hex");
  const expiresAt = new Date(now.getTime() + CHALLENGE_LIFETIME_MS);
  const message = buildChallengeMessage({
    address,
    chainId: context.chainId,
    domain: context.domain,
    expiresAt,
    issuedAt: now,
    nonce,
    origin: context.origin,
    purpose: input.purpose,
  });

  return db.authChallenge.create({
    data: {
      address,
      chainId: BigInt(context.chainId),
      domain: context.domain,
      expiresAt,
      issuedAt: now,
      message,
      nonce,
      origin: context.origin,
      purpose: input.purpose,
    },
  });
}

export async function verifyChallenge(
  db: ChallengeDatabase,
  context: ChallengeContext,
  input: ChallengeVerification,
  now = new Date(),
) {
  const address = canonicalizeAddress(input.address);
  if (!AUTH_CHALLENGE_PURPOSES.includes(input.purpose)) throw new Error("Invalid challenge purpose");

  const challenge = await db.authChallenge.findUnique({ where: { message: input.message } });
  if (!challenge) throw new Error("Invalid challenge");
  if (
    challenge.domain !== context.domain ||
    challenge.origin !== context.origin ||
    !Number.isSafeInteger(context.chainId) ||
    context.chainId <= 0 ||
    challenge.chainId !== BigInt(context.chainId)
  ) {
    throw new Error("Challenge context mismatch");
  }

  let expectedMessage: string;
  try {
    const storedAddress = canonicalizeAddress(challenge.address);
    const storedChainId = Number(challenge.chainId);
    if (storedAddress !== challenge.address || !Number.isSafeInteger(storedChainId) || storedChainId <= 0) {
      throw new Error();
    }
    expectedMessage = buildChallengeMessage({
      address: storedAddress,
      nonce: challenge.nonce,
      purpose: challenge.purpose,
      domain: challenge.domain,
      origin: challenge.origin,
      chainId: storedChainId,
      issuedAt: challenge.issuedAt,
      expiresAt: challenge.expiresAt,
    });
  } catch {
    throw new Error("Invalid challenge metadata");
  }
  if (challenge.message !== input.message || expectedMessage !== challenge.message) {
    throw new Error("Invalid challenge metadata");
  }
  if (challenge.address !== address) throw new Error("Challenge address mismatch");
  if (challenge.purpose !== input.purpose) throw new Error("Challenge purpose mismatch");
  if (challenge.consumedAt) throw new Error("Challenge already used");
  if (challenge.expiresAt <= now) throw new Error("Challenge expired");

  let valid = false;
  try {
    valid = await verifyMessage({ address, message: input.message, signature: input.signature });
  } catch {}
  if (!valid) throw new Error("Invalid wallet signature");

  const consumed = await db.authChallenge.updateMany({
    where: {
      id: challenge.id,
      address,
      nonce: challenge.nonce,
      purpose: input.purpose,
      domain: challenge.domain,
      origin: challenge.origin,
      chainId: challenge.chainId,
      message: input.message,
      issuedAt: challenge.issuedAt,
      consumedAt: null,
      expiresAt: { equals: challenge.expiresAt, gt: now },
    },
    data: { consumedAt: now },
  });
  if (consumed.count !== 1) {
    const current = await db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } });
    if (current.consumedAt) throw new Error("Challenge already used");
    if (current.expiresAt <= now) throw new Error("Challenge expired");
    throw new Error("Invalid challenge metadata");
  }

  return db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } });
}
