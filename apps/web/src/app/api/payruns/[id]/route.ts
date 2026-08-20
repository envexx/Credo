import { requireRequestMembership } from "../../../../lib/auth/request";
import { db } from "../../../../lib/db";
import { errorResponse, json } from "../../../../lib/http";
import { buildBatchPayRequest } from "../../../../lib/payroll/service";
import { encodeFunctionData } from "viem";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { membership } = await requireRequestMembership(request); const payRun = await db.payRun.findFirst({ where: { id: (await params).id, organizationId: membership.organizationId }, include: { items: { orderBy: { position: "asc" } }, verificationJobs: { orderBy: { createdAt: "desc" }, take: 1 }, settlement: true } });
    if (!payRun) throw new Error("Pay run not found");
    const paymentRequest = payRun.status === "APPROVED" && process.env.BATCH_PAY_ADDRESS ? buildBatchPayRequest(payRun, process.env.BATCH_PAY_ADDRESS) : null;
    return json({ payRun: { ...payRun, totalAmountAtomic: payRun.totalAmountAtomic.toString(), items: payRun.items.map((item) => ({ ...item, amountAtomic: item.amountAtomic.toString() })), verificationJobs: payRun.verificationJobs.map((job) => ({ ...job, sourceChainKey: job.sourceChainKey.toString() })), settlement: payRun.settlement ? { ...payRun.settlement, receiptUrl: `/receipts/${payRun.settlement.publicToken}`, amountAtomic: payRun.settlement.amountAtomic.toString(), excessAmountAtomic: payRun.settlement.excessAmountAtomic.toString(), sourceChainKey: payRun.settlement.sourceChainKey.toString(), sourceBlockHeight: payRun.settlement.sourceBlockHeight.toString(), sourceTransactionIndex: payRun.settlement.sourceTransactionIndex.toString() } : null, paymentRequest: paymentRequest ? { to: paymentRequest.address, data: encodeFunctionData(paymentRequest) } : null } });
  } catch (error) { return errorResponse(error); }
}
