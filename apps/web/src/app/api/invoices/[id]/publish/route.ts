import { requireCapability } from "../../../../../lib/auth/authorize";
import { requireRequestMembership } from "../../../../../lib/auth/request";
import { db } from "../../../../../lib/db";
import { errorResponse, json } from "../../../../../lib/http";
import { creditcoinRelayerFromEnv } from "../../../../../lib/invoices/relayer";
import { publishInvoice } from "../../../../../lib/invoices/service";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { membership } = await requireRequestMembership(request);
    requireCapability(membership, "APPROVE_PAYMENTS");
    const invoice = await publishInvoice(db, creditcoinRelayerFromEnv(), membership.organizationId, (await params).id);
    return json({ invoice: { ...invoice, amountAtomic: invoice.amountAtomic.toString() } });
  } catch (error) { return errorResponse(error); }
}
