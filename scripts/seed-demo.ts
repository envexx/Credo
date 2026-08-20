import { PrismaClient } from "@prisma/client";
import { addressPattern, checked, required } from "./release-lib.ts";

const env = required(["DATABASE_URL", "DEMO_RECEIVER_ADDRESS", "DEMO_SOURCE_TOKEN_ADDRESS"]);
const receiver = checked(env.DEMO_RECEIVER_ADDRESS, addressPattern, "DEMO_RECEIVER_ADDRESS");
const token = checked(env.DEMO_SOURCE_TOKEN_ADDRESS, addressPattern, "DEMO_SOURCE_TOKEN_ADDRESS");
const db = new PrismaClient({ datasourceUrl: env.DATABASE_URL });
const expiresAt = new Date(Date.now() + 7 * 86_400_000);

await db.$transaction(async (tx) => {
  await tx.organization.upsert({ where: { id: "demo-organization" }, create: { id: "demo-organization", name: "ProofPay Demo", receiverAddress: receiver }, update: { receiverAddress: receiver } });
  await tx.invoice.upsert({ where: { id: "demo-invoice" }, create: { id: "demo-invoice", organizationId: "demo-organization", token, receiver, amountAtomic: 500_000_000n, expiresAt }, update: { token, receiver, amountAtomic: 500_000_000n, expiresAt } });
  await tx.payRun.upsert({ where: { id: "demo-payrun" }, create: { id: "demo-payrun", organizationId: "demo-organization", token, totalAmountAtomic: 300_000_000n, expiresAt }, update: { token, totalAmountAtomic: 300_000_000n, expiresAt } });
  await tx.payItem.deleteMany({ where: { payRunId: "demo-payrun" } });
  await tx.payItem.createMany({ data: [{ organizationId: "demo-organization", payRunId: "demo-payrun", receiver, amountAtomic: 100_000_000n, position: 0 }, { organizationId: "demo-organization", payRunId: "demo-payrun", receiver, amountAtomic: 200_000_000n, position: 1 }] });
});
await db.$disconnect();
console.log("Seeded demo-invoice and demo-payrun; no transaction hashes were created.");
