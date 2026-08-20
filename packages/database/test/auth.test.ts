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

  it("allows only one Alpha membership for a canonical wallet", async () => {
    const [first, second] = await Promise.all([
      db.organization.create({ data: { name: "First" } }),
      db.organization.create({ data: { name: "Second" } }),
    ]);
    const walletAddress = "0x0000000000000000000000000000000000000001";
    await db.member.create({ data: { organizationId: first.id, walletAddress, role: "OWNER" } });

    await expect(
      db.member.create({ data: { organizationId: second.id, walletAddress, role: "VIEWER" } }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("rejects a cross-tenant audit actor", async () => {
    const [first, second] = await Promise.all([
      db.organization.create({ data: { name: "First" } }),
      db.organization.create({ data: { name: "Second" } }),
    ]);
    const member = await db.member.create({
      data: { organizationId: first.id, walletAddress: "0x0000000000000000000000000000000000000001", role: "OWNER" },
    });

    await expect(
      db.auditLog.create({
        data: { organizationId: second.id, actorMemberId: member.id, action: "ORGANIZATION_CREATED" },
      }),
    ).rejects.toMatchObject({ code: "P2003" });
  });
});
