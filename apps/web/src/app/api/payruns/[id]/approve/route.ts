import { requireRequestMembership } from "../../../../../lib/auth/request";
import { db } from "../../../../../lib/db";
import { errorResponse, json } from "../../../../../lib/http";
import { creditcoinRelayerFromEnv } from "../../../../../lib/invoices/relayer";
import { approvePayRun } from "../../../../../lib/payroll/service";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) { try { const { membership } = await requireRequestMembership(request); const sourceChainKey = process.env.SOURCE_CHAIN_KEY; if (!sourceChainKey || !/^\d+$/.test(sourceChainKey)) throw new Error("Payment source chain is not configured"); const payRun = await approvePayRun(db, creditcoinRelayerFromEnv(), membership.organizationId, (await params).id, BigInt(sourceChainKey), membership); const { approvals, ...data } = payRun; return json({ payRun: { ...data, approvalCount: approvals.length, totalAmountAtomic: payRun.totalAmountAtomic.toString(), items: payRun.items.map((item) => ({ ...item, amountAtomic: item.amountAtomic.toString() })) } }); } catch (error) { return errorResponse(error); } }
