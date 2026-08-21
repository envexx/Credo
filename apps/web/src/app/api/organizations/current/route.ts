import { requireRequestMembership } from "../../../../lib/auth/request";
import { errorResponse, json } from "../../../../lib/http";

export async function GET(request: Request) {
  try {
    const { membership } = await requireRequestMembership(request);
    return json({
      organization: {
        id: membership.organization.id,
        name: membership.organization.name,
        receiverAddress: membership.organization.receiverAddress,
        approvalQuorum: membership.organization.approvalQuorum,
        maxPayRunAmountAtomic: membership.organization.maxPayRunAmountAtomic?.toString() ?? null,
        sourceChainKey: process.env.SOURCE_CHAIN_KEY ?? null,
      },
      member: { id: membership.id, walletAddress: membership.walletAddress, role: membership.role },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
