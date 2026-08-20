import { db } from "../../../lib/db";

type HealthDb = {
  $queryRawUnsafe(query: string): Promise<unknown>;
  verificationJob: { findFirst(args: object): Promise<{ updatedAt: Date } | null> };
};

export async function health(database: HealthDb) {
  await database.$queryRawUnsafe("SELECT 1");
  const last = await database.verificationJob.findFirst({
    where: { creditcoinTxHash: { not: null } },
    orderBy: { updatedAt: "desc" },
    select: { updatedAt: true },
  });
  return {
    status: "ok",
    database: "ok",
    lastIndexedCreditcoinBlock: null,
    lastSuccessfulProofSubmissionAt: last?.updatedAt.toISOString() ?? null,
  } as const;
}

export async function GET() {
  try {
    return Response.json(await health(db), { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ status: "unavailable", database: "unavailable" }, { status: 503 });
  }
}
