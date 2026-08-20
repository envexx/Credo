import { PrismaClient } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getAddress, keccak256, stringToHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { createSiweMessage } from "viem/siwe";
import { issueChallenge, verifyChallenge } from "./challenge";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/proofpay_test?schema=public";
const db = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
const now = new Date("2026-08-20T10:00:00.000Z");
const account = privateKeyToAccount(keccak256(stringToHex("ProofPay deterministic auth test account")));
const otherAccount = privateKeyToAccount(keccak256(stringToHex("ProofPay deterministic auth test account 2")));
const input = {
  address: "0x0000000000000000000000000000000000000001",
  purpose: "SIGN_IN" as const,
  domain: "proofpay.test",
  origin: "https://proofpay.test",
  chainId: 11155111,
};

async function cleanDatabase() {
  const [database] = await db.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`;
  if (database?.name !== "proofpay_test") throw new Error("Refusing to clean a non-test database");
  await db.$executeRawUnsafe('TRUNCATE TABLE "AuthChallenge", "AuditLog", "Member", "Organization" CASCADE');
}

describe("wallet challenges", () => {
  beforeEach(cleanDatabase);
  afterAll(() => db.$disconnect());

  it("persists the exact signed message and bound metadata", async () => {
    const challenge = await issueChallenge(db, input, now);
    const expectedMessage = createSiweMessage({
      address: getAddress(input.address),
      chainId: input.chainId,
      domain: input.domain,
      expirationTime: new Date("2026-08-20T10:05:00.000Z"),
      issuedAt: now,
      nonce: challenge.nonce,
      statement: "ProofPay authorization purpose: SIGN_IN",
      uri: input.origin,
      version: "1",
    });

    expect(challenge).toMatchObject({
      address: getAddress(input.address),
      purpose: "SIGN_IN",
      domain: input.domain,
      origin: input.origin,
      chainId: BigInt(input.chainId),
      issuedAt: now,
      expiresAt: new Date("2026-08-20T10:05:00.000Z"),
      message: expectedMessage,
      consumedAt: null,
    });
    await expect(db.authChallenge.findUniqueOrThrow({ where: { message: expectedMessage } })).resolves.toMatchObject({
      id: challenge.id,
      nonce: challenge.nonce,
    });
  });

  it("verifies a real wallet signature and consumes the challenge", async () => {
    const challenge = await issueChallenge(db, { ...input, address: account.address }, now);
    const signature = await account.signMessage({ message: challenge.message });

    const verified = await verifyChallenge(
      db,
      {
        address: account.address,
        message: challenge.message,
        purpose: "SIGN_IN",
        signature,
      },
      new Date(now.getTime() + 1_000),
    );

    expect(verified).toMatchObject({ id: challenge.id, address: account.address });
    expect(verified.consumedAt).toEqual(new Date(now.getTime() + 1_000));
  });

  it("rejects an invalid signature without consuming the challenge", async () => {
    const challenge = await issueChallenge(db, { ...input, address: account.address }, now);
    const signature = await otherAccount.signMessage({ message: challenge.message });

    await expect(
      verifyChallenge(db, { address: account.address, message: challenge.message, purpose: "SIGN_IN", signature }, now),
    ).rejects.toThrow("Invalid wallet signature");
    await expect(db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).resolves.toMatchObject({
      consumedAt: null,
    });
  });

  it("rejects expired, wrong-address, and wrong-purpose verification without consumption", async () => {
    const expired = await issueChallenge(db, { ...input, address: account.address }, now);
    const expiredSignature = await account.signMessage({ message: expired.message });
    await expect(
      verifyChallenge(
        db,
        { address: account.address, message: expired.message, purpose: "SIGN_IN", signature: expiredSignature },
        new Date(now.getTime() + 5 * 60 * 1_000),
      ),
    ).rejects.toThrow("Challenge expired");

    const wrongAddress = await issueChallenge(db, { ...input, address: account.address }, now);
    const wrongAddressSignature = await otherAccount.signMessage({ message: wrongAddress.message });
    await expect(
      verifyChallenge(
        db,
        {
          address: otherAccount.address,
          message: wrongAddress.message,
          purpose: "SIGN_IN",
          signature: wrongAddressSignature,
        },
        now,
      ),
    ).rejects.toThrow("Challenge address mismatch");

    const wrongPurpose = await issueChallenge(db, { ...input, address: account.address }, now);
    const wrongPurposeSignature = await account.signMessage({ message: wrongPurpose.message });
    await expect(
      verifyChallenge(
        db,
        {
          address: account.address,
          message: wrongPurpose.message,
          purpose: "CHANGE_RECEIVER_WALLET",
          signature: wrongPurposeSignature,
        },
        now,
      ),
    ).rejects.toThrow("Challenge purpose mismatch");

    expect(
      await db.authChallenge.count({ where: { id: { in: [expired.id, wrongAddress.id, wrongPurpose.id] }, consumedAt: null } }),
    ).toBe(3);
  });

  it("allows exactly one concurrent verification and reports the other as replay", async () => {
    const challenge = await issueChallenge(db, { ...input, address: account.address }, now);
    const signature = await account.signMessage({ message: challenge.message });
    const verify = () =>
      verifyChallenge(
        db,
        { address: account.address, message: challenge.message, purpose: "SIGN_IN", signature },
        new Date(now.getTime() + 1_000),
      );

    const results = await Promise.allSettled([verify(), verify()]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const [replay] = results.filter((result) => result.status === "rejected");
    expect(replay).toMatchObject({ reason: new Error("Challenge already used") });
    expect((await db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).consumedAt).not.toBeNull();
  });

  it("rejects invalid EVM addresses through viem validation", async () => {
    await expect(issueChallenge(db, { ...input, address: "0x1234" }, now)).rejects.toThrow();
    expect(await db.authChallenge.count()).toBe(0);
  });
});
