import { requireRequestMembership } from "../../../../lib/auth/request";
import { db } from "../../../../lib/db";
import { errorResponse, json } from "../../../../lib/http";
import { encodeFunctionData } from "viem";

const erc20 = [{ type: "function", name: "transfer", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ name: "", type: "bool" }] }] as const;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { membership } = await requireRequestMembership(request);
    const { id } = await params;
    const invoice = await db.invoice.findFirst({
      where: { id, organizationId: membership.organizationId },
      include: { verificationJobs: { orderBy: { createdAt: "desc" }, take: 1 }, settlement: true },
    });
    if (!invoice) throw new Error("Invoice not found");
    const walletChainId = Number(process.env.AUTH_CHAIN_ID); const sourceChainKey = process.env.SOURCE_CHAIN_KEY;
    const paymentRequest = invoice.status === "OPEN" && Number.isSafeInteger(walletChainId) && sourceChainKey && /^\d+$/.test(sourceChainKey) ? { to: invoice.token, data: encodeFunctionData({ abi: erc20, functionName: "transfer", args: [invoice.receiver as `0x${string}`, invoice.amountAtomic] }), walletChainId, sourceChainKey } : null;
    return json({ invoice: { ...invoice, amountAtomic: invoice.amountAtomic.toString(), settlement: invoice.settlement ? { ...invoice.settlement, receiptUrl: `/receipts/${invoice.settlement.publicToken}`, amountAtomic: invoice.settlement.amountAtomic.toString(), excessAmountAtomic: invoice.settlement.excessAmountAtomic.toString(), sourceChainKey: invoice.settlement.sourceChainKey.toString(), sourceBlockHeight: invoice.settlement.sourceBlockHeight.toString(), sourceTransactionIndex: invoice.settlement.sourceTransactionIndex.toString() } : null, verificationJobs: invoice.verificationJobs.map((job) => ({ id: job.id, status: job.status, attempts: job.attempts, maxAttempts: job.maxAttempts, availableAt: job.availableAt, sourceChainKey: job.sourceChainKey.toString(), sourceTxHash: job.sourceTxHash, creditcoinTxHash: job.creditcoinTxHash, createdAt: job.createdAt, updatedAt: job.updatedAt })), paymentRequest } });
  } catch (error) { return errorResponse(error); }
}
