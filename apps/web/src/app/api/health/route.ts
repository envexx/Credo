import { db } from "../../../lib/db";

type HealthDb = {
  $queryRawUnsafe(query: string): Promise<unknown>;
  verificationJob: { count(args: object): Promise<number>; findFirst(args: object): Promise<{ updatedAt: Date } | null> };
  settlement: { findFirst(args: object): Promise<{ finalizedAt: Date } | null> };
};

export async function health(database: HealthDb, timeoutMs = 3_000) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const work = (async () => {
    await database.$queryRawUnsafe("SELECT 1");
    const [activeVerificationJobs, terminalFailures, last, settlement] = await Promise.all([
      database.verificationJob.count({ where: { status: { in: ["QUEUED", "WAITING_ATTESTATION", "PROOF_READY", "SUBMITTED_TO_CREDITCOIN", "RETRYABLE_FAILED"] } } }),
      database.verificationJob.count({ where: { status: "TERMINAL_FAILED" } }),
      database.verificationJob.findFirst({ where: { creditcoinTxHash: { not: null } }, orderBy: { updatedAt: "desc" }, select: { updatedAt: true } }),
      database.settlement.findFirst({ orderBy: { finalizedAt: "desc" }, select: { finalizedAt: true } }),
    ]);
    return {
      status: "ok",
      database: "ok",
      activeVerificationJobs,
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
    return Response.json(await health(db), { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ status: "unavailable", database: "unavailable" }, { status: 503 });
  }
}
