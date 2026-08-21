import { ProofNotReadyError, type ProofBundle } from "@proofpay/attestcoin";
import type { PrismaClient, ReconciliationCode, VerificationJob } from "@prisma/client";
import type { Hex } from "viem";
import { indexSettlementEvents, type SettlementEvent } from "./index-settlement-events.js";

type SubmittedPayment = { onchainId: Hex; sourceChainKey: bigint; sourceTxHash: Hex; creditcoinTxHash: Hex; token: string };

export type VerificationWorkerDeps = {
  db: PrismaClient;
  workerId: string;
  attestcoin: { getProof(request: { chainKey: bigint; txHash: Hex }): Promise<ProofBundle> };
  settlement: {
    submitInvoice(onchainId: Hex, proof: ProofBundle): Promise<Hex>;
    submitPayRun(onchainId: Hex, proof: ProofBundle): Promise<Hex>;
    confirm?(payment: SubmittedPayment): Promise<SettlementEvent | null>;
  };
  now?: () => Date;
};

const reconciliationCodes = ["UNDERPAID", "OVERPAID", "WRONG_TOKEN", "WRONG_RECEIVER", "WRONG_AMOUNT", "INCOMPLETE_PAY_RUN"] as const;
function failureCode(error: unknown): ReconciliationCode | null {
  const message = error instanceof Error ? error.message.toUpperCase() : "";
  return reconciliationCodes.find((code) => message.includes(code)) ?? (message.includes("UNDERPAY") ? "UNDERPAID" : null);
}

async function fail(job: VerificationJob, error: unknown, deps: VerificationWorkerDeps, now: Date) {
  const code = failureCode(error), terminal = code !== null || job.attempts >= job.maxAttempts;
  return deps.db.$transaction(async (tx) => {
    const failed = await tx.verificationJob.update({ where: { id: job.id }, data: { status: terminal ? "TERMINAL_FAILED" : "RETRYABLE_FAILED", availableAt: new Date(now.getTime() + 30_000), leasedBy: null, leaseExpiresAt: null, lastError: error instanceof Error ? error.message : "Verification failed" } });
    if (code && !await tx.reconciliationException.findFirst({ where: { organizationId: job.organizationId, invoiceId: job.invoiceId, payRunId: job.payRunId, code, resolvedAt: null } })) await tx.reconciliationException.create({ data: { organizationId: job.organizationId, invoiceId: job.invoiceId, payRunId: job.payRunId, code } });
    return failed;
  });
}

export async function processVerificationJob(jobId: string, deps: VerificationWorkerDeps) {
  const now = (deps.now ?? (() => new Date()))();
  const job = await deps.db.verificationJob.findFirst({
    where: { id: jobId, leasedBy: deps.workerId, leaseExpiresAt: { gt: now } },
    include: { invoice: true, payRun: true },
  });
  const obligation = job?.invoice ?? job?.payRun;
  if (!job || !obligation?.onchainId || (job.invoiceId === null) === (job.payRunId === null)) throw new Error("Verification job is not leased for an obligation");
  if (job.creditcoinTxHash) {
    try {
      if (!deps.settlement.confirm) throw new Error("Settlement confirmation is not configured");
      const event = await deps.settlement.confirm({
        onchainId: obligation.onchainId as Hex,
        sourceChainKey: job.sourceChainKey,
        sourceTxHash: job.sourceTxHash as Hex,
        creditcoinTxHash: job.creditcoinTxHash as Hex,
        token: obligation.token,
      });
      if (!event) return deps.db.verificationJob.update({ where: { id: job.id }, data: { availableAt: new Date(now.getTime() + 15_000), leasedBy: null, leaseExpiresAt: null } });
      await indexSettlementEvents(deps.db, [event]);
      return deps.db.verificationJob.findUniqueOrThrow({ where: { id: job.id } });
    } catch (error) {
      return fail(job, error, deps, now);
    }
  }

  try {
    const proof = await deps.attestcoin.getProof({ chainKey: job.sourceChainKey, txHash: job.sourceTxHash as Hex });
    await deps.db.verificationJob.update({ where: { id: job.id }, data: { status: "PROOF_READY" } });
    const creditcoinTxHash = job.invoice
      ? await deps.settlement.submitInvoice(obligation.onchainId as Hex, proof)
      : await deps.settlement.submitPayRun(obligation.onchainId as Hex, proof);
    return deps.db.verificationJob.update({
      where: { id: job.id },
      data: { status: "SUBMITTED_TO_CREDITCOIN", creditcoinTxHash: creditcoinTxHash.toLowerCase(), leasedBy: null, leaseExpiresAt: null, lastError: null },
    });
  } catch (error) {
    if (error instanceof ProofNotReadyError) {
      return deps.db.verificationJob.update({ where: { id: job.id }, data: { status: "WAITING_ATTESTATION", availableAt: new Date(now.getTime() + 30_000), leasedBy: null, leaseExpiresAt: null, lastError: error.message } });
    }
    return fail(job, error, deps, now);
  }
}
