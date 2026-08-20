import { Prisma, type PrismaClient, type VerificationJob } from "@prisma/client";

const LEASE_DURATION_MS = 30_000;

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
          'RETRYABLE_FAILED'::"VerificationJobStatus"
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
          attempts = job.attempts + 1,
          "updatedAt" = CURRENT_TIMESTAMP
      FROM candidate
      WHERE job.id = candidate.id
      RETURNING job.*
    `);
    return job ?? null;
  });
}
