import type { PrismaClient } from "@prisma/client";
import { pathToFileURL } from "node:url";
import { db } from "@proofpay/database";

type HealthDb = Pick<PrismaClient, "$queryRawUnsafe"> & {
  verificationJob: {
    count(args: object): Promise<number>;
    findFirst(args: object): Promise<{ updatedAt: Date } | null>;
  };
  workerHeartbeat: { findFirst(args: object): Promise<{ heartbeatAt: Date } | null> };
};

export async function workerHealth(database: HealthDb, now = new Date()) {
  await database.$queryRawUnsafe("SELECT 1");
  const [leasedJobs, activeJobs, stalledJobs, terminalFailures, last, heartbeat] = await Promise.all([
    database.verificationJob.count({ where: { leaseExpiresAt: { gt: now } } }),
    database.verificationJob.count({ where: { status: { in: ["QUEUED", "WAITING_ATTESTATION", "PROOF_READY", "SUBMITTED_TO_CREDITCOIN", "RETRYABLE_FAILED"] } } }),
    database.verificationJob.count({ where: { status: { in: ["QUEUED", "WAITING_ATTESTATION", "PROOF_READY", "SUBMITTED_TO_CREDITCOIN", "RETRYABLE_FAILED"] }, updatedAt: { lt: new Date(now.getTime() - 5 * 60_000) }, OR: [{ leaseExpiresAt: null }, { leaseExpiresAt: { lt: now } }] } }),
    database.verificationJob.count({ where: { status: "TERMINAL_FAILED" } }),
    database.verificationJob.findFirst({ where: { creditcoinTxHash: { not: null } }, orderBy: { updatedAt: "desc" }, select: { updatedAt: true } }),
    database.workerHeartbeat.findFirst({ orderBy: { heartbeatAt: "desc" }, select: { heartbeatAt: true } }),
  ]);
  const worker = !heartbeat ? "missing" : heartbeat.heartbeatAt < new Date(now.getTime() - 60_000) ? "stale" : "healthy";
  return { status: worker === "healthy" && stalledJobs === 0 ? "ok" : "degraded", worker, heartbeatAt: heartbeat?.heartbeatAt.toISOString() ?? null, leasedJobs, activeJobs, stalledJobs, terminalFailures, lastSuccessfulProofSubmissionAt: last?.updatedAt.toISOString() ?? null } as const;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  workerHealth(db).then((value) => { console.log(JSON.stringify(value)); if (value.status !== "ok") process.exitCode = 1; }).catch(() => process.exit(1)).finally(() => db.$disconnect());
}
