import { requireRequestMembership } from "../../../../../lib/auth/request";
import { db } from "../../../../../lib/db";
import { errorResponse, HttpError, json, readJsonObject, requiredString } from "../../../../../lib/http";
import { updatePaymentPolicy } from "../../../../../lib/organizations/service";

export async function PATCH(request: Request) {
  try {
    const { membership } = await requireRequestMembership(request); const body = await readJsonObject(request);
    const quorum = Number(requiredString(body, "approvalQuorum"));
    const rawLimit = body.maxPayRunAmountAtomic;
    if (typeof rawLimit !== "string" || (rawLimit && !/^\d+$/.test(rawLimit))) throw new HttpError(400, "Invalid payment policy");
    const organization = await updatePaymentPolicy(db, membership.id, membership.organizationId, quorum, rawLimit ? BigInt(rawLimit) : null);
    return json({ policy: { approvalQuorum: organization.approvalQuorum, maxPayRunAmountAtomic: organization.maxPayRunAmountAtomic?.toString() ?? null } });
  } catch (error) { return errorResponse(error); }
}
