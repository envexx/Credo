import { db } from "../../../lib/db";

type HealthDb = {
  $queryRawUnsafe(query: string): Promise<unknown>;
  verificationJob: { count(args: object): Promise<number>; findFirst(args: object): Promise<{ updatedAt: Date } | null> };
  settlement: { findFirst(args: object): Promise<{ finalizedAt: Date } | null> };
  workerHeartbeat: { findFirst(args: object): Promise<{ heartbeatAt: Date } | null> };
};

export async function health(database: HealthDb, timeoutMs = 15_000, now = new Date()) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const work = (async () => {
    await database.$queryRawUnsafe("SELECT 1");
    const active = { status: { in: ["QUEUED", "WAITING_ATTESTATION", "PROOF_READY", "SUBMITTED_TO_CREDITCOIN", "RETRYABLE_FAILED"] } };
    const [activeVerificationJobs, stalledVerificationJobs, terminalFailures, last, settlement, heartbeat] = await Promise.all([
      database.verificationJob.count({ where: active }),
      database.verificationJob.count({ where: { ...active, updatedAt: { lt: new Date(now.getTime() - 5 * 60_000) }, OR: [{ leaseExpiresAt: null }, { leaseExpiresAt: { lt: now } }] } }),
      database.verificationJob.count({ where: { status: "TERMINAL_FAILED" } }),
      database.verificationJob.findFirst({ where: { creditcoinTxHash: { not: null } }, orderBy: { updatedAt: "desc" }, select: { updatedAt: true } }),
      database.settlement.findFirst({ orderBy: { finalizedAt: "desc" }, select: { finalizedAt: true } }),
      database.workerHeartbeat.findFirst({ orderBy: { heartbeatAt: "desc" }, select: { heartbeatAt: true } }),
    ]);
    const worker = !heartbeat ? "missing" : heartbeat.heartbeatAt < new Date(now.getTime() - 60_000) ? "stale" : "healthy";
    return {
      status: worker === "healthy" && stalledVerificationJobs === 0 ? "ok" : "degraded",
      database: "ok",
      worker,
      workerHeartbeatAt: heartbeat?.heartbeatAt.toISOString() ?? null,
      activeVerificationJobs,
      stalledVerificationJobs,
      terminalFailures,
      lastSuccessfulProofSubmissionAt: last?.updatedAt.toISOString() ?? null,
      lastFinalizedSettlementAt: settlement?.finalizedAt.toISOString() ?? null,
    } as const;
  })();
  const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("health timeout")), timeoutMs); });
  return Promise.race([work, timeout]).finally(() => { if (timer) clearTimeout(timer); });
}

export async function GET() {
  try {
    const result = await health(db); const unavailable = process.env.WORKER_HEALTH_REQUIRED === "true" && result.status !== "ok";
    return Response.json(result, { status: unavailable ? 503 : 200, headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ status: "unavailable", database: "unavailable" }, { status: 503 });
  }
}
