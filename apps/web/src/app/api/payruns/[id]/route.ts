import { requireRequestMembership } from "../../../../lib/auth/request";
import { db } from "../../../../lib/db";
import { errorResponse, json } from "../../../../lib/http";
import { buildBatchPayRequest } from "../../../../lib/payroll/service";
import { encodeFunctionData } from "viem";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { membership } = await requireRequestMembership(request); const payRun = await db.payRun.findFirst({ where: { id: (await params).id, organizationId: membership.organizationId }, include: { items: { orderBy: { position: "asc" } }, approvals: { select: { memberId: true } }, organization: { select: { approvalQuorum: true } }, verificationJobs: { orderBy: { createdAt: "desc" }, take: 1 }, settlement: true } });
    if (!payRun) throw new Error("Pay run not found");
    const walletChainId = Number(process.env.AUTH_CHAIN_ID); const sourceChainKey = process.env.SOURCE_CHAIN_KEY;
    const paymentRequest = payRun.status === "APPROVED" && process.env.BATCH_PAY_ADDRESS && Number.isSafeInteger(walletChainId) && sourceChainKey && /^\d+$/.test(sourceChainKey) ? buildBatchPayRequest(payRun, process.env.BATCH_PAY_ADDRESS) : null;
    const { approvals, organization, ...data } = payRun;
    return json({ payRun: { ...data, approvalProgress: { count: approvals.length, required: organization.approvalQuorum, approvedByCurrentMember: approvals.some(({ memberId }) => memberId === membership.id) }, totalAmountAtomic: payRun.totalAmountAtomic.toString(), items: payRun.items.map((item) => ({ ...item, amountAtomic: item.amountAtomic.toString() })), verificationJobs: payRun.verificationJobs.map((job) => ({ id: job.id, status: job.status, attempts: job.attempts, maxAttempts: job.maxAttempts, availableAt: job.availableAt, sourceChainKey: job.sourceChainKey.toString(), sourceTxHash: job.sourceTxHash, creditcoinTxHash: job.creditcoinTxHash, createdAt: job.createdAt, updatedAt: job.updatedAt })), settlement: payRun.settlement ? { ...payRun.settlement, receiptUrl: `/receipts/${payRun.settlement.publicToken}`, amountAtomic: payRun.settlement.amountAtomic.toString(), excessAmountAtomic: payRun.settlement.excessAmountAtomic.toString(), sourceChainKey: payRun.settlement.sourceChainKey.toString(), sourceBlockHeight: payRun.settlement.sourceBlockHeight.toString(), sourceTransactionIndex: payRun.settlement.sourceTransactionIndex.toString() } : null, paymentRequest: paymentRequest ? { to: paymentRequest.address, data: encodeFunctionData(paymentRequest), walletChainId, sourceChainKey } : null } });
  } catch (error) { return errorResponse(error); }
}
