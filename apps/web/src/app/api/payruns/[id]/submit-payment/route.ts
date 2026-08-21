import { requireCapability } from "../../../../../lib/auth/authorize";
import { requireRequestMembership } from "../../../../../lib/auth/request";
import { db } from "../../../../../lib/db";
import { errorResponse, json, readJsonObject, requiredSourceChainKey, requiredString } from "../../../../../lib/http";
import { submitPayRunPayment } from "../../../../../lib/payroll/service";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) { try { const { membership } = await requireRequestMembership(request); requireCapability(membership, "APPROVE_PAYMENTS"); const body = await readJsonObject(request); const job = await submitPayRunPayment(db, membership.organizationId, (await params).id, requiredSourceChainKey(body), requiredString(body, "sourceTxHash"), requiredString(body, "idempotencyKey")); return json({ job: { ...job, sourceChainKey: job.sourceChainKey.toString() } }, 202); } catch (error) { return errorResponse(error); } }
