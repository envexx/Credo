import { requireCapability } from "../../../lib/auth/authorize";
import { requireRequestMembership } from "../../../lib/auth/request";
import { db } from "../../../lib/db";
import { errorResponse, json, readJsonObject, requiredSourceToken, requiredString, requiredUint } from "../../../lib/http";
import { createPayRun } from "../../../lib/payroll/service";

const view = (payRun: any) => ({ ...payRun, totalAmountAtomic: payRun.totalAmountAtomic.toString(), items: payRun.items?.map((item: any) => ({ ...item, amountAtomic: item.amountAtomic.toString() })) });
export async function GET(request: Request) { try { const { membership } = await requireRequestMembership(request); const payRuns = await db.payRun.findMany({ where: { organizationId: membership.organizationId }, include: { items: { orderBy: { position: "asc" } } }, orderBy: { createdAt: "desc" } }); return json({ payRuns: payRuns.map(view) }); } catch (error) { return errorResponse(error); } }
export async function POST(request: Request) {
  try {
    const { membership } = await requireRequestMembership(request); requireCapability(membership, "MANAGE_PAYMENTS"); const body = await readJsonObject(request);
    if (!Array.isArray(body.items)) throw new Error("Invalid pay run");
    const payRun = await createPayRun(db, { organizationId: membership.organizationId, token: requiredSourceToken(body), expiresAt: new Date(requiredString(body, "expiresAt")), items: body.items.map((raw) => { if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid pay item"); const item = raw as Record<string, unknown>; return { receiver: requiredString(item, "receiver"), amountAtomic: requiredUint(item, "amountAtomic") }; }) }, requiredString(body, "idempotencyKey"));
    return json({ payRun: view(payRun) }, 201);
  } catch (error) { return errorResponse(error); }
}
