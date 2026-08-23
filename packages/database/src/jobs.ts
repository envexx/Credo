import { Prisma, type PrismaClient, type VerificationJob } from "@prisma/client";

const LEASE_DURATION_MS = 30_000;

export async function heartbeatWorker(db: PrismaClient, workerId: string, now = new Date()) {
  if (!workerId || Number.isNaN(now.getTime())) throw new Error("Invalid worker heartbeat");
  return db.$transaction(async (tx) => {
    await tx.workerHeartbeat.deleteMany({ where: { heartbeatAt: { lt: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1_000) } } });
    return tx.workerHeartbeat.upsert({ where: { workerId }, update: { heartbeatAt: now }, create: { workerId, heartbeatAt: now } });
  });
}

export async function leaseNextJob(db: PrismaClient, workerId: string, now: Date): Promise<VerificationJob | null> {
  if (!workerId) throw new Error("Worker id is required");
  if (Number.isNaN(now.getTime())) throw new Error("Lease time must be valid");

  return db.$transaction(async (tx) => {
    const [job] = await tx.$queryRaw<VerificationJob[]>(Prisma.sql`
      WITH candidate AS (
        SELECT id
        FROM "VerificationJob"
        WHERE status IN (
          'QUEUED'::"VerificationJobStatus",
          'WAITING_ATTESTATION'::"VerificationJobStatus",
          'PROOF_READY'::"VerificationJobStatus",
          'RETRYABLE_FAILED'::"VerificationJobStatus",
          'SUBMITTED_TO_CREDITCOIN'::"VerificationJobStatus"
        )
          AND "availableAt" <= CURRENT_TIMESTAMP
          AND attempts < "maxAttempts"
          AND ("leaseExpiresAt" IS NULL OR "leaseExpiresAt" <= CURRENT_TIMESTAMP)
        ORDER BY "availableAt", "createdAt", id
        FOR UPDATE SKIP LOCKED
        LIMIT 1
      )
      UPDATE "VerificationJob" AS job
      SET "leasedBy" = ${workerId},
          "leaseExpiresAt" = CURRENT_TIMESTAMP + (${LEASE_DURATION_MS} * INTERVAL '1 millisecond'),
          attempts = job.attempts + CASE WHEN job.status IN ('SUBMITTED_TO_CREDITCOIN'::"VerificationJobStatus", 'WAITING_ATTESTATION'::"VerificationJobStatus") THEN 0 ELSE 1 END,
          "updatedAt" = CURRENT_TIMESTAMP
      FROM candidate
      WHERE job.id = candidate.id
      RETURNING job.*
    `);
    return job ?? null;
  });
}
