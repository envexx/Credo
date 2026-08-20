import { randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { getAddress, verifyMessage, type Hex } from "viem";
import { createSiweMessage } from "viem/siwe";

export const AUTH_CHALLENGE_PURPOSES = ["SIGN_IN", "CHANGE_RECEIVER_WALLET"] as const;
export type AuthChallengePurpose = (typeof AUTH_CHALLENGE_PURPOSES)[number];

export type ChallengeInput = {
  address: string;
  purpose: AuthChallengePurpose;
  domain: string;
  origin: string;
  chainId: number;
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

export async function issueChallenge(db: PrismaClient, input: ChallengeInput, now = new Date()) {
  const address = canonicalizeAddress(input.address);
  const url = new URL(input.origin);
  if (url.origin !== input.origin || url.host.toLowerCase() !== input.domain.toLowerCase()) {
    throw new Error("Challenge origin does not match domain");
  }
  if (!Number.isSafeInteger(input.chainId) || input.chainId <= 0) throw new Error("Invalid chain ID");
  if (!AUTH_CHALLENGE_PURPOSES.includes(input.purpose)) throw new Error("Invalid challenge purpose");

  const nonce = randomBytes(24).toString("hex");
  const expiresAt = new Date(now.getTime() + CHALLENGE_LIFETIME_MS);
  const message = createSiweMessage({
    address,
    chainId: input.chainId,
    domain: input.domain,
    expirationTime: expiresAt,
    issuedAt: now,
    nonce,
    statement: `ProofPay authorization purpose: ${input.purpose}`,
    uri: input.origin,
    version: "1",
  });

  return db.authChallenge.create({
    data: {
      address,
      chainId: BigInt(input.chainId),
      domain: input.domain,
      expiresAt,
      issuedAt: now,
      message,
      nonce,
      origin: input.origin,
      purpose: input.purpose,
    },
  });
}

export async function verifyChallenge(db: PrismaClient, input: ChallengeVerification, now = new Date()) {
  const address = canonicalizeAddress(input.address);
  if (!AUTH_CHALLENGE_PURPOSES.includes(input.purpose)) throw new Error("Invalid challenge purpose");

  const challenge = await db.authChallenge.findUnique({ where: { message: input.message } });
  if (!challenge) throw new Error("Invalid challenge");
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
      purpose: input.purpose,
      message: input.message,
      consumedAt: null,
      expiresAt: { gt: now },
    },
    data: { consumedAt: now },
  });
  if (consumed.count !== 1) {
    const current = await db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } });
    if (current.consumedAt) throw new Error("Challenge already used");
    throw new Error("Challenge expired");
  }

  return db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } });
}
