import { requireCapability } from "../../../lib/auth/authorize";
import { requireRequestMembership } from "../../../lib/auth/request";
import { db } from "../../../lib/db";
import { errorResponse, json, readJsonObject, requiredString } from "../../../lib/http";
import { getException, listExceptions, resolveException } from "../../../lib/reconciliation/service";

const view = (item: Awaited<ReturnType<typeof getException>>) => item && ({ ...item, approvalProgress: { count: item.approvals.length, required: item.organization.approvalQuorum }, organization: undefined, approvals: undefined, differenceAtomic: item.differenceAtomic?.toString() ?? null, invoice: item.invoice && { ...item.invoice, amountAtomic: item.invoice.amountAtomic.toString() }, payRun: item.payRun && { ...item.payRun, totalAmountAtomic: item.payRun.totalAmountAtomic.toString() } });

export async function GET(request: Request) { try { const { membership } = await requireRequestMembership(request); const id = new URL(request.url).searchParams.get("id"); if (id) { const item = await getException(db, membership.organizationId, id); return item ? json({ exception: view(item) }) : json({ error: "Not found" }, 404); } return json({ exceptions: (await listExceptions(db, membership.organizationId)).map(view) }); } catch (error) { return errorResponse(error); } }

export async function PATCH(request: Request) { try { const { membership } = await requireRequestMembership(request); requireCapability(membership, "MANAGE_ACCOUNTING"); const body = await readJsonObject(request); return json({ exception: view(await resolveException(db, membership.organizationId, requiredString(body, "id"), membership.id, requiredString(body, "note"))) }); } catch (error) { return errorResponse(error); } }
