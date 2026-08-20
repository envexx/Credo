import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "../src/client";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/proofpay_test?schema=public";
const db = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });

async function cleanDatabase() {
  const [database] = await db.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`;
  if (database?.name !== "proofpay_test") throw new Error("Refusing to clean a non-test database");
  await db.$executeRawUnsafe('TRUNCATE TABLE "AuditLog", "Member", "Organization" CASCADE');
}

describe("auth persistence constraints", () => {
  beforeEach(cleanDatabase);
  afterAll(() => db.$disconnect());

  it("allows only one Alpha membership in a concurrent checksum/lowercase wallet race", async () => {
    const [first, second] = await Promise.all([
      db.organization.create({
        data: { name: "First", receiverAddress: "0x0000000000000000000000000000000000000001" },
      }),
      db.organization.create({
        data: { name: "Second", receiverAddress: "0x0000000000000000000000000000000000000002" },
      }),
    ]);
    const walletAddress = "0x0A649632dDE6FC83db25e62De98f65A2B7c48752";
    const walletAddressKey = walletAddress.toLowerCase();

    const results = await Promise.allSettled([
      db.member.create({ data: { organizationId: first.id, walletAddress, walletAddressKey, role: "OWNER" } }),
      db.member.create({
        data: { organizationId: second.id, walletAddress: walletAddressKey, walletAddressKey, role: "VIEWER" },
      }),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.find((result) => result.status === "rejected")).toMatchObject({ reason: { code: "P2002" } });
  });

  it("requires the wallet key to equal the lowercase wallet address", async () => {
    const organization = await db.organization.create({
      data: { name: "First", receiverAddress: "0x0000000000000000000000000000000000000001" },
    });
    await expect(
      db.member.create({
        data: {
          organizationId: organization.id,
          walletAddress: "0x0A649632dDE6FC83db25e62De98f65A2B7c48752",
          walletAddressKey: "0x0000000000000000000000000000000000000001",
          role: "OWNER",
        },
      }),
    ).rejects.toThrow();
    expect(await db.member.count()).toBe(0);
  });

  it("rejects a cross-tenant audit actor", async () => {
    const [first, second] = await Promise.all([
      db.organization.create({
        data: { name: "First", receiverAddress: "0x0000000000000000000000000000000000000001" },
      }),
      db.organization.create({
        data: { name: "Second", receiverAddress: "0x0000000000000000000000000000000000000002" },
      }),
    ]);
    const member = await db.member.create({
      data: {
        organizationId: first.id,
        walletAddress: "0x0000000000000000000000000000000000000001",
        walletAddressKey: "0x0000000000000000000000000000000000000001",
        role: "OWNER",
      },
    });

    await expect(
      db.auditLog.create({
        data: { organizationId: second.id, actorMemberId: member.id, action: "ORGANIZATION_CREATED" },
      }),
    ).rejects.toMatchObject({ code: "P2003" });
  });

  it("requires every organization receiver to be an EVM address", async () => {
    await expect(
      db.organization.create({ data: { name: "Invalid receiver", receiverAddress: "0x1234" } }),
    ).rejects.toThrow();
    expect(await db.organization.count()).toBe(0);
  });

  it("requires organization receivers to use canonical lowercase storage", async () => {
    await expect(
      db.organization.create({
        data: { name: "Mixed-case receiver", receiverAddress: "0x0A649632dDE6FC83db25e62De98f65A2B7c48752" },
      }),
    ).rejects.toThrow();
    await expect(
      db.organization.create({
        data: { name: "Lowercase receiver", receiverAddress: "0x0a649632dde6fc83db25e62de98f65a2b7c48752" },
      }),
    ).resolves.toMatchObject({ receiverAddress: "0x0a649632dde6fc83db25e62de98f65a2b7c48752" });
  });

  it("requires receiver-change challenges to have one lowercase target and sign-ins to have none", async () => {
    const base = {
      address: "0x0000000000000000000000000000000000000001",
      chainId: 11155111n,
      domain: "proofpay.test",
      expiresAt: new Date("2026-08-21T10:05:00Z"),
      issuedAt: new Date("2026-08-21T10:00:00Z"),
      message: "message-1",
      nonce: "nonce-1",
      origin: "https://proofpay.test",
    };
    await expect(
      db.authChallenge.create({ data: { ...base, purpose: "CHANGE_RECEIVER_WALLET" } }),
    ).rejects.toThrow();
    await expect(
      db.authChallenge.create({
        data: {
          ...base,
          message: "message-2",
          nonce: "nonce-2",
          purpose: "SIGN_IN",
          nextReceiver: "0x0000000000000000000000000000000000000002",
        },
      }),
    ).rejects.toThrow();
  });
});
