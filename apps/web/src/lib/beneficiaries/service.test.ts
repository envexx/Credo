import { PrismaClient } from "@prisma/client";
import { afterAll, beforeEach, expect, it } from "vitest";
import { addBeneficiary, verifyBeneficiary } from "./service";

const db = new PrismaClient({ datasourceUrl: process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/proofpay_test?schema=public" });
beforeEach(async () => { const [database] = await db.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`; if (database?.name !== "proofpay_test") throw new Error("Refusing to clean a non-test database"); await db.$executeRawUnsafe('TRUNCATE TABLE "Organization" CASCADE'); });
afterAll(() => db.$disconnect());

it("adds and independently verifies a tenant-scoped beneficiary", async () => {
  const organization = await db.organization.create({ data: { name: "Beneficiary test", receiverAddress: "0x0000000000000000000000000000000000000001" } });
  const admin = await db.member.create({ data: { organizationId: organization.id, walletAddress: "0x0000000000000000000000000000000000000011", walletAddressKey: "0x0000000000000000000000000000000000000011", role: "ADMIN" } });
  const approver = await db.member.create({ data: { organizationId: organization.id, walletAddress: "0x0000000000000000000000000000000000000012", walletAddressKey: "0x0000000000000000000000000000000000000012", role: "APPROVER" } });

  const beneficiary = await addBeneficiary(db, admin.id, organization.id, "Alice", 1n, "0x0000000000000000000000000000000000000002");
  expect(beneficiary.verifiedAt).toBeNull();
  const verified = await verifyBeneficiary(db, approver.id, organization.id, beneficiary.id);
  expect(verified).toMatchObject({ verifiedByMemberId: approver.id });
  expect(verified.verifiedAt).toBeInstanceOf(Date);
  expect(await db.auditLog.count()).toBe(2);
});
