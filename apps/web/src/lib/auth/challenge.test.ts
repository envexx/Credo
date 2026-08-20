import { PrismaClient, type Prisma } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getAddress, keccak256, stringToHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { createSiweMessage } from "viem/siwe";
import { issueChallenge, normalizeWalletAddress, verifyChallenge } from "./challenge";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/proofpay_test?schema=public";
const db = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
const now = new Date("2026-08-20T10:00:00.000Z");
const account = privateKeyToAccount(keccak256(stringToHex("ProofPay deterministic auth test account")));
const otherAccount = privateKeyToAccount(keccak256(stringToHex("ProofPay deterministic auth test account 2")));
const thirdAccount = privateKeyToAccount(keccak256(stringToHex("ProofPay deterministic auth test account 3")));
const context = {
  domain: "proofpay.test",
  origin: "https://proofpay.test",
  chainId: 11155111,
};
const input = {
  address: "0x0000000000000000000000000000000000000001",
  purpose: "SIGN_IN" as const,
};
const metadataTampering = [
  ["address", { address: otherAccount.address }],
  ["nonce", { nonce: "bad!" }],
  ["purpose statement", { purpose: "CHANGE_RECEIVER_WALLET", nextReceiver: otherAccount.address.toLowerCase() }],
  ["domain", { domain: "attacker.test" }],
  ["origin/URI", { origin: "https://attacker.test" }],
  ["chain ID", { chainId: 1n }],
  ["issued-at", { issuedAt: new Date(now.getTime() + 1_000) }],
  ["expiry", { expiresAt: new Date(now.getTime() + 60_000) }],
] satisfies Array<[string, Prisma.AuthChallengeUpdateInput]>;

async function cleanDatabase() {
  const [database] = await db.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`;
  if (database?.name !== "proofpay_test") throw new Error("Refusing to clean a non-test database");
  await db.$executeRawUnsafe('TRUNCATE TABLE "AuthChallenge", "AuditLog", "Member", "Organization" CASCADE');
}

describe("wallet challenges", () => {
  beforeEach(cleanDatabase);
  afterAll(() => db.$disconnect());

  it("normalizes a wallet into canonical and case-insensitive persistence values", () => {
    expect(normalizeWalletAddress(account.address.toLowerCase())).toEqual({
      walletAddress: account.address,
      walletAddressKey: account.address.toLowerCase(),
    });
  });

  it("persists the exact signed message and bound metadata", async () => {
    const challenge = await issueChallenge(db, context, input, now);
    const expectedMessage = createSiweMessage({
      address: getAddress(input.address),
      chainId: context.chainId,
      domain: context.domain,
      expirationTime: new Date("2026-08-20T10:05:00.000Z"),
      issuedAt: now,
      nonce: challenge.nonce,
      statement: "ProofPay authorization purpose: SIGN_IN",
      uri: context.origin,
      version: "1",
    });

    expect(challenge).toMatchObject({
      address: getAddress(input.address),
      purpose: "SIGN_IN",
      domain: context.domain,
      origin: context.origin,
      chainId: BigInt(context.chainId),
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

  it("binds a canonical receiver target into persisted metadata and exact SIWE bytes", async () => {
    const nextReceiver = otherAccount.address.toLowerCase();
    const challenge = await issueChallenge(
      db,
      context,
      { address: account.address, purpose: "CHANGE_RECEIVER_WALLET", nextReceiver },
      now,
    );

    expect(challenge).toMatchObject({
      nextReceiver,
      message: expect.stringContaining(`receiver: ${nextReceiver}`),
    });
    expect(challenge.message).toBe(
      createSiweMessage({
        address: account.address,
        chainId: context.chainId,
        domain: context.domain,
        expirationTime: challenge.expiresAt,
        issuedAt: now,
        nonce: challenge.nonce,
        statement: `ProofPay authorization purpose: CHANGE_RECEIVER_WALLET; receiver: ${nextReceiver}`,
        uri: context.origin,
        version: "1",
      }),
    );
  });

  it("admits one of 32 concurrent same-wallet challenges and keeps one row", async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 32 }, () => issueChallenge(db, context, { ...input, address: account.address }, now)),
    );

    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect(results.filter(({ status }) => status === "rejected")).toHaveLength(31);
    expect(results.find(({ status }) => status === "rejected")).toMatchObject({
      reason: new Error("Challenge issuance limited"),
    });
    expect(await db.authChallenge.count()).toBe(1);
  });

  it("caps global active challenges and prunes expired and old consumed rows", async () => {
    for (let index = 1; index <= 64; index += 1) {
      await issueChallenge(
        db,
        context,
        { ...input, address: `0x${index.toString(16).padStart(40, "0")}` },
        now,
      );
    }
    await expect(
      issueChallenge(db, context, { ...input, address: "0x0000000000000000000000000000000000000065" }, now),
    ).rejects.toThrow("Challenge issuance limited");
    expect(await db.authChallenge.count()).toBe(64);

    const afterExpiry = new Date(now.getTime() + 5 * 60 * 1_000);
    await issueChallenge(
      db,
      context,
      { ...input, address: "0x0000000000000000000000000000000000000066" },
      afterExpiry,
    );
    expect(await db.authChallenge.count()).toBe(1);

    await db.authChallenge.updateMany({
      data: { consumedAt: new Date(now.getTime() - 10 * 60 * 1_000), expiresAt: new Date(now.getTime() + 60 * 60 * 1_000) },
    });
    await issueChallenge(
      db,
      context,
      { ...input, address: "0x0000000000000000000000000000000000000067" },
      now,
    );
    expect(await db.authChallenge.count()).toBe(1);
  });

  it("verifies a real wallet signature and consumes the challenge", async () => {
    const challenge = await issueChallenge(db, context, { ...input, address: account.address }, now);
    const signature = await account.signMessage({ message: challenge.message });

    const verified = await verifyChallenge(
      db,
      context,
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
    const challenge = await issueChallenge(db, context, { ...input, address: account.address }, now);
    const signature = await otherAccount.signMessage({ message: challenge.message });

    await expect(
      verifyChallenge(
        db,
        context,
        { address: account.address, message: challenge.message, purpose: "SIGN_IN", signature },
        now,
      ),
    ).rejects.toThrow("Invalid wallet signature");
    await expect(db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).resolves.toMatchObject({
      consumedAt: null,
    });
  });

  it.each([
    ["domain", { ...context, domain: "attacker.test" }],
    ["origin", { ...context, origin: "https://attacker.test" }],
    ["chain ID", { ...context, chainId: 1 }],
  ])("rejects a wrong trusted %s without consuming the challenge", async (_field, trustedContext) => {
    const challenge = await issueChallenge(db, context, { ...input, address: account.address }, now);
    const signature = await account.signMessage({ message: challenge.message });

    await expect(
      verifyChallenge(
        db,
        trustedContext,
        { address: account.address, message: challenge.message, purpose: "SIGN_IN", signature },
        now,
      ),
    ).rejects.toThrow("Challenge context mismatch");
    expect((await db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).consumedAt).toBeNull();
  });

  it.each(metadataTampering)("rejects tampered stored SIWE %s without consuming the challenge", async (_field, data) => {
    const challenge = await issueChallenge(db, context, { ...input, address: account.address }, now);
    const signature = await account.signMessage({ message: challenge.message });
    await db.authChallenge.update({ where: { id: challenge.id }, data });

    await expect(
      verifyChallenge(
        db,
        context,
        { address: account.address, message: challenge.message, purpose: "SIGN_IN", signature },
        now,
      ),
    ).rejects.toThrow();
    expect((await db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).consumedAt).toBeNull();
  });

  it("rejects a tampered stored and submitted SIWE version without consuming the challenge", async () => {
    const challenge = await issueChallenge(db, context, { ...input, address: account.address }, now);
    const message = challenge.message.replace("Version: 1", "Version: 2");
    const signature = await account.signMessage({ message });
    await db.authChallenge.update({ where: { id: challenge.id }, data: { message } });

    await expect(
      verifyChallenge(db, context, { address: account.address, message, purpose: "SIGN_IN", signature }, now),
    ).rejects.toThrow("Invalid challenge metadata");
    expect((await db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).consumedAt).toBeNull();
  });

  it("rejects expired, wrong-address, and wrong-purpose verification without consumption", async () => {
    const expired = await issueChallenge(db, context, { ...input, address: thirdAccount.address }, now);
    const expiredSignature = await thirdAccount.signMessage({ message: expired.message });
    await expect(
      verifyChallenge(
        db,
        context,
        { address: thirdAccount.address, message: expired.message, purpose: "SIGN_IN", signature: expiredSignature },
        new Date(now.getTime() + 5 * 60 * 1_000),
      ),
    ).rejects.toThrow("Challenge expired");

    const wrongAddress = await issueChallenge(db, context, { ...input, address: account.address }, now);
    const wrongAddressSignature = await otherAccount.signMessage({ message: wrongAddress.message });
    await expect(
      verifyChallenge(
        db,
        context,
        {
          address: otherAccount.address,
          message: wrongAddress.message,
          purpose: "SIGN_IN",
          signature: wrongAddressSignature,
        },
        now,
      ),
    ).rejects.toThrow("Challenge address mismatch");

    const wrongPurpose = await issueChallenge(db, context, { ...input, address: otherAccount.address }, now);
    const wrongPurposeSignature = await otherAccount.signMessage({ message: wrongPurpose.message });
    await expect(
      verifyChallenge(
        db,
        context,
        {
          address: otherAccount.address,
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
    const challenge = await issueChallenge(db, context, { ...input, address: account.address }, now);
    const signature = await account.signMessage({ message: challenge.message });
    const verify = () =>
      verifyChallenge(
        db,
        context,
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
    await expect(issueChallenge(db, context, { ...input, address: "0x1234" }, now)).rejects.toThrow();
    expect(await db.authChallenge.count()).toBe(0);
  });
});
