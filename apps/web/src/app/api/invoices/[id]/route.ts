import { requireRequestMembership } from "../../../../lib/auth/request";
import { db } from "../../../../lib/db";
import { errorResponse, json } from "../../../../lib/http";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { membership } = await requireRequestMembership(request);
    const { id } = await params;
    const invoice = await db.invoice.findFirst({
      where: { id, organizationId: membership.organizationId },
      include: { verificationJobs: { orderBy: { createdAt: "desc" }, take: 1 }, settlement: true },
    });
    if (!invoice) throw new Error("Invoice not found");
    return json({ invoice: { ...invoice, amountAtomic: invoice.amountAtomic.toString(), settlement: invoice.settlement ? { ...invoice.settlement, receiptUrl: `/receipts/${invoice.settlement.publicToken}`, amountAtomic: invoice.settlement.amountAtomic.toString(), excessAmountAtomic: invoice.settlement.excessAmountAtomic.toString(), sourceChainKey: invoice.settlement.sourceChainKey.toString(), sourceBlockHeight: invoice.settlement.sourceBlockHeight.toString(), sourceTransactionIndex: invoice.settlement.sourceTransactionIndex.toString() } : null, verificationJobs: invoice.verificationJobs.map((job) => ({ ...job, sourceChainKey: job.sourceChainKey.toString() })) } });
  } catch (error) { return errorResponse(error); }
}
