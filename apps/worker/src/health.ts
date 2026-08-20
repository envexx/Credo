import type { PrismaClient } from "@prisma/client";
import { pathToFileURL } from "node:url";
import { db } from "@proofpay/database";

type HealthDb = Pick<PrismaClient, "$queryRawUnsafe"> & {
  verificationJob: {
    count(args: object): Promise<number>;
    findFirst(args: object): Promise<{ updatedAt: Date } | null>;
  };
};

export async function workerHealth(database: HealthDb, now = new Date()) {
  await database.$queryRawUnsafe("SELECT 1");
  const [leasedJobs, last] = await Promise.all([
    database.verificationJob.count({ where: { leaseExpiresAt: { gt: now } } }),
    database.verificationJob.findFirst({ where: { creditcoinTxHash: { not: null } }, orderBy: { updatedAt: "desc" }, select: { updatedAt: true } }),
  ]);
  return { status: "ok", heartbeatAt: now.toISOString(), leasedJobs, lastSuccessfulProofSubmissionAt: last?.updatedAt.toISOString() ?? null } as const;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  workerHealth(db).then((value) => console.log(JSON.stringify(value))).catch(() => process.exit(1)).finally(() => db.$disconnect());
}
