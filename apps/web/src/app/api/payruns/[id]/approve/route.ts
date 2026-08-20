import { requireRequestMembership } from "../../../../../lib/auth/request";
import { db } from "../../../../../lib/db";
import { errorResponse, json } from "../../../../../lib/http";
import { creditcoinRelayerFromEnv } from "../../../../../lib/invoices/relayer";
import { approvePayRun } from "../../../../../lib/payroll/service";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) { try { const { membership } = await requireRequestMembership(request); const payRun = await approvePayRun(db, creditcoinRelayerFromEnv(), membership.organizationId, (await params).id, membership); return json({ payRun: { ...payRun, totalAmountAtomic: payRun.totalAmountAtomic.toString(), items: payRun.items.map((item) => ({ ...item, amountAtomic: item.amountAtomic.toString() })) } }); } catch (error) { return errorResponse(error); } }
