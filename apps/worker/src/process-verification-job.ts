import { ProofNotReadyError, type ProofBundle } from "@proofpay/attestcoin";
import type { PrismaClient } from "@prisma/client";
import type { Hex } from "viem";

export type VerificationWorkerDeps = {
  db: PrismaClient;
  workerId: string;
  attestcoin: { getProof(request: { chainKey: bigint; txHash: Hex }): Promise<ProofBundle> };
  settlement: { submitInvoice(onchainId: Hex, proof: ProofBundle): Promise<Hex>; submitPayRun(onchainId: Hex, proof: ProofBundle): Promise<Hex> };
  now?: () => Date;
};

export async function processVerificationJob(jobId: string, deps: VerificationWorkerDeps) {
  const now = (deps.now ?? (() => new Date()))();
  const job = await deps.db.verificationJob.findFirst({
    where: { id: jobId, leasedBy: deps.workerId, leaseExpiresAt: { gt: now } },
    include: { invoice: true, payRun: true },
  });
  const obligation = job?.invoice ?? job?.payRun;
  if (!job || !obligation?.onchainId || (job.invoiceId === null) === (job.payRunId === null)) throw new Error("Verification job is not leased for an obligation");
  if (job.creditcoinTxHash) return job;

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
    return deps.db.verificationJob.update({
      where: { id: job.id },
      data: { status: job.attempts >= job.maxAttempts ? "TERMINAL_FAILED" : "RETRYABLE_FAILED", availableAt: new Date(now.getTime() + 30_000), leasedBy: null, leaseExpiresAt: null, lastError: error instanceof Error ? error.message : "Verification failed" },
    });
  }
}
