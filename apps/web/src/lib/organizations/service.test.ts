import { PrismaClient } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { getAddress, keccak256, stringToHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { issueChallenge } from "../auth/challenge";
import type { SessionPayload } from "../auth/session";
import { changeReceiverWallet, ensureOrganizationForWallet } from "./service";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/proofpay_test?schema=public";
const db = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
afterAll(() => db.$disconnect());
const owner = privateKeyToAccount(keccak256(stringToHex("ProofPay organization owner")));
const nextReceiver = privateKeyToAccount(keccak256(stringToHex("ProofPay next receiver"))).address;
const context = { domain: "proofpay.test", origin: "https://proofpay.test", chainId: 11155111 };
const now = new Date("2026-08-20T10:00:00.000Z");

function sessionFor(membership: Awaited<ReturnType<typeof ensureOrganizationForWallet>>): SessionPayload {
  return {
    walletAddress: membership.walletAddress as SessionPayload["walletAddress"],
    organizationId: membership.organizationId,
    memberId: membership.id,
    role: membership.role,
    sessionVersion: membership.sessionVersion,
    issuedAt: Math.floor(now.getTime() / 1_000),
    expiresAt: Math.floor(now.getTime() / 1_000) + 3_600,
  };
}

async function cleanDatabase() {
  const [database] = await db.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`;
  if (database?.name !== "proofpay_test") throw new Error("Refusing to clean a non-test database");
  await db.$executeRawUnsafe('TRUNCATE TABLE "AuthChallenge", "AuditLog", "Member", "Organization" CASCADE');
}

describe("organization bootstrap", () => {
  beforeEach(cleanDatabase);

  it("atomically creates the owner organization and bootstrap audit", async () => {
    const membership = await ensureOrganizationForWallet(db, owner.address.toLowerCase());

    expect(membership).toMatchObject({
      role: "OWNER",
      walletAddress: owner.address,
      organization: { receiverAddress: owner.address.toLowerCase() },
    });
    await expect(db.auditLog.findMany()).resolves.toEqual([
      expect.objectContaining({
        organizationId: membership.organizationId,
        actorMemberId: membership.id,
        action: "ORGANIZATION_CREATED",
        previousValue: null,
        nextValue: owner.address.toLowerCase(),
      }),
    ]);
  });

  it("returns one winner for repeated and concurrent checksum variants without orphan organizations", async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        ensureOrganizationForWallet(db, index % 2 === 0 ? owner.address : owner.address.toLowerCase()),
      ),
    );

    expect(new Set(results.map(({ id }) => id))).toEqual(new Set([results[0]!.id]));
    expect(new Set(results.map(({ organizationId }) => organizationId))).toEqual(
      new Set([results[0]!.organizationId]),
    );
    expect(await db.organization.count()).toBe(1);
    expect(await db.member.count()).toBe(1);
    expect(await db.auditLog.count()).toBe(1);

    const repeated = await ensureOrganizationForWallet(db, owner.address);
    expect(repeated.id).toBe(results[0]!.id);
    expect(await db.organization.count()).toBe(1);
    expect(await db.auditLog.count()).toBe(1);
  });

  it("rejects invalid wallet addresses without partial rows", async () => {
    await expect(ensureOrganizationForWallet(db, getAddress("0x0000000000000000000000000000000000000000").slice(0, -1))).rejects.toThrow();
    expect(await db.organization.count()).toBe(0);
    expect(await db.member.count()).toBe(0);
    expect(await db.auditLog.count()).toBe(0);
  });
});

describe("receiver wallet control", () => {
  beforeEach(cleanDatabase);

  it("changes the canonical receiver and audits before/after in one owner-authorized operation", async () => {
    const membership = await ensureOrganizationForWallet(db, owner.address);
    const challenge = await issueChallenge(
      db,
      context,
      { address: owner.address, purpose: "CHANGE_RECEIVER_WALLET", nextReceiver },
      now,
    );
    const signature = await owner.signMessage({ message: challenge.message });

    const changed = await changeReceiverWallet(
      db,
      context,
      sessionFor(membership),
      { receiverAddress: nextReceiver.toLowerCase(), message: challenge.message, signature },
      new Date(now.getTime() + 1_000),
    );

    expect(changed.receiverAddress).toBe(nextReceiver.toLowerCase());
    await expect(db.organization.findUniqueOrThrow({ where: { id: membership.organizationId } })).resolves.toMatchObject({
      receiverAddress: nextReceiver.toLowerCase(),
    });
    await expect(
      db.auditLog.findFirstOrThrow({ where: { action: "RECEIVER_WALLET_CHANGED" } }),
    ).resolves.toMatchObject({
      organizationId: membership.organizationId,
      actorMemberId: membership.id,
      previousValue: owner.address.toLowerCase(),
      nextValue: nextReceiver.toLowerCase(),
    });
    expect((await db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).consumedAt).toEqual(
      new Date(now.getTime() + 1_000),
    );
  });

  it("rejects using a signature bound to receiver A for receiver B without side effects", async () => {
    const membership = await ensureOrganizationForWallet(db, owner.address);
    const receiverB = privateKeyToAccount(keccak256(stringToHex("ProofPay receiver B"))).address;
    const challenge = await issueChallenge(
      db,
      context,
      { address: owner.address, purpose: "CHANGE_RECEIVER_WALLET", nextReceiver },
      now,
    );
    const signature = await owner.signMessage({ message: challenge.message });

    await expect(
      changeReceiverWallet(
        db,
        context,
        sessionFor(membership),
        { receiverAddress: receiverB, message: challenge.message, signature },
        now,
      ),
    ).rejects.toThrow("Challenge target mismatch");
    expect((await db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).consumedAt).toBeNull();
    expect((await db.organization.findUniqueOrThrow({ where: { id: membership.organizationId } })).receiverAddress).toBe(
      owner.address.toLowerCase(),
    );
    expect(await db.auditLog.count({ where: { action: "RECEIVER_WALLET_CHANGED" } })).toBe(0);
  });

  it("rechecks the current database role and denies an operator despite an OWNER cookie claim", async () => {
    const membership = await ensureOrganizationForWallet(db, owner.address);
    const staleOwnerSession = sessionFor(membership);
    await db.member.update({ where: { id: membership.id }, data: { role: "OPERATOR" } });
    const challenge = await issueChallenge(
      db,
      context,
      { address: owner.address, purpose: "CHANGE_RECEIVER_WALLET", nextReceiver },
      now,
    );
    const signature = await owner.signMessage({ message: challenge.message });

    await expect(
      changeReceiverWallet(
        db,
        context,
        staleOwnerSession,
        { receiverAddress: nextReceiver, message: challenge.message, signature },
        now,
      ),
    ).rejects.toThrow("Forbidden");
    expect((await db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).consumedAt).toBeNull();
    expect((await db.organization.findUniqueOrThrow({ where: { id: membership.organizationId } })).receiverAddress).toBe(
      owner.address.toLowerCase(),
    );
    expect(await db.auditLog.count({ where: { action: "RECEIVER_WALLET_CHANGED" } })).toBe(0);
  });

  it("rejects cross-tenant actor claims before consuming or mutating", async () => {
    const membership = await ensureOrganizationForWallet(db, owner.address);
    const otherOwner = privateKeyToAccount(keccak256(stringToHex("ProofPay other organization owner")));
    const otherMembership = await ensureOrganizationForWallet(db, otherOwner.address);
    const challenge = await issueChallenge(
      db,
      context,
      { address: owner.address, purpose: "CHANGE_RECEIVER_WALLET", nextReceiver },
      now,
    );
    const signature = await owner.signMessage({ message: challenge.message });
    const crossTenant = { ...sessionFor(membership), organizationId: otherMembership.organizationId };

    await expect(
      changeReceiverWallet(
        db,
        context,
        crossTenant,
        { receiverAddress: nextReceiver, message: challenge.message, signature },
        now,
      ),
    ).rejects.toThrow("Unauthorized");
    expect((await db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).consumedAt).toBeNull();
    expect(await db.auditLog.count({ where: { action: "RECEIVER_WALLET_CHANGED" } })).toBe(0);
    expect((await db.organization.findUniqueOrThrow({ where: { id: membership.organizationId } })).receiverAddress).toBe(
      owner.address.toLowerCase(),
    );
    expect(
      (await db.organization.findUniqueOrThrow({ where: { id: otherMembership.organizationId } })).receiverAddress,
    ).toBe(otherOwner.address.toLowerCase());
  });

  it.each([
    ["stale", "CHANGE_RECEIVER_WALLET" as const, new Date(now.getTime() + 5 * 60 * 1_000), "Challenge expired"],
    ["wrong-purpose", "SIGN_IN" as const, now, "Challenge purpose mismatch"],
  ])("rejects a %s receiver authorization without consuming it", async (_case, purpose, attemptAt, error) => {
    const membership = await ensureOrganizationForWallet(db, owner.address);
    const challenge = await issueChallenge(
      db,
      context,
      { address: owner.address, purpose, ...(purpose === "CHANGE_RECEIVER_WALLET" ? { nextReceiver } : {}) },
      now,
    );
    const signature = await owner.signMessage({ message: challenge.message });

    await expect(
      changeReceiverWallet(
        db,
        context,
        sessionFor(membership),
        { receiverAddress: nextReceiver, message: challenge.message, signature },
        attemptAt,
      ),
    ).rejects.toThrow(error);
    expect((await db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).consumedAt).toBeNull();
    expect(await db.auditLog.count({ where: { action: "RECEIVER_WALLET_CHANGED" } })).toBe(0);
  });

  it("rejects replay and leaves the first receiver/audit unchanged", async () => {
    const membership = await ensureOrganizationForWallet(db, owner.address);
    const challenge = await issueChallenge(
      db,
      context,
      { address: owner.address, purpose: "CHANGE_RECEIVER_WALLET", nextReceiver },
      now,
    );
    const signature = await owner.signMessage({ message: challenge.message });
    const authorization = { receiverAddress: nextReceiver, message: challenge.message, signature };
    await changeReceiverWallet(db, context, sessionFor(membership), authorization, now);

    await expect(
      changeReceiverWallet(
        db,
        context,
        sessionFor(membership),
        { ...authorization, receiverAddress: owner.address },
        new Date(now.getTime() + 1_000),
      ),
    ).rejects.toThrow("Challenge already used");
    expect((await db.organization.findUniqueOrThrow({ where: { id: membership.organizationId } })).receiverAddress).toBe(
      nextReceiver.toLowerCase(),
    );
    expect(await db.auditLog.count({ where: { action: "RECEIVER_WALLET_CHANGED" } })).toBe(1);
  });

  it("rejects a no-op without consuming authorization or adding an audit", async () => {
    const membership = await ensureOrganizationForWallet(db, owner.address);
    const challenge = await issueChallenge(
      db,
      context,
      { address: owner.address, purpose: "CHANGE_RECEIVER_WALLET", nextReceiver: owner.address },
      now,
    );
    const signature = await owner.signMessage({ message: challenge.message });

    await expect(
      changeReceiverWallet(
        db,
        context,
        sessionFor(membership),
        { receiverAddress: owner.address.toLowerCase(), message: challenge.message, signature },
        now,
      ),
    ).rejects.toThrow("Receiver wallet unchanged");
    expect((await db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).consumedAt).toBeNull();
    expect(await db.auditLog.count({ where: { action: "RECEIVER_WALLET_CHANGED" } })).toBe(0);
  });

  it("rolls back the receiver and challenge consumption when the audit write fails", async () => {
    const membership = await ensureOrganizationForWallet(db, owner.address);
    const challenge = await issueChallenge(
      db,
      context,
      { address: owner.address, purpose: "CHANGE_RECEIVER_WALLET", nextReceiver },
      now,
    );
    const signature = await owner.signMessage({ message: challenge.message });
    await db.$executeRawUnsafe(`
      CREATE FUNCTION fail_receiver_audit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW."action" = 'RECEIVER_WALLET_CHANGED' THEN
          RAISE EXCEPTION 'forced audit failure';
        END IF;
        RETURN NEW;
      END $$
    `);
    await db.$executeRawUnsafe(`
      CREATE TRIGGER fail_receiver_audit_trigger BEFORE INSERT ON "AuditLog"
      FOR EACH ROW EXECUTE FUNCTION fail_receiver_audit()
    `);

    try {
      await expect(
        changeReceiverWallet(
          db,
          context,
          sessionFor(membership),
          { receiverAddress: nextReceiver, message: challenge.message, signature },
          now,
        ),
      ).rejects.toThrow();
    } finally {
      await db.$executeRawUnsafe('DROP TRIGGER fail_receiver_audit_trigger ON "AuditLog"');
      await db.$executeRawUnsafe("DROP FUNCTION fail_receiver_audit()");
    }

    expect((await db.organization.findUniqueOrThrow({ where: { id: membership.organizationId } })).receiverAddress).toBe(
      owner.address.toLowerCase(),
    );
    expect((await db.authChallenge.findUniqueOrThrow({ where: { id: challenge.id } })).consumedAt).toBeNull();
    expect(await db.auditLog.count({ where: { action: "RECEIVER_WALLET_CHANGED" } })).toBe(0);
  });
});
