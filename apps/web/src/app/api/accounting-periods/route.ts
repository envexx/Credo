import { requireRequestMembership } from "../../../lib/auth/request";
import { db } from "../../../lib/db";
import { errorResponse, json, readJsonObject, requiredString } from "../../../lib/http";
import { closeAccountingPeriod, listClosedPeriods } from "../../../lib/reports/service";

export async function GET(request: Request) { try { const { membership } = await requireRequestMembership(request); return json({ periods: await listClosedPeriods(db, membership.organizationId) }); } catch (error) { return errorResponse(error); } }
export async function POST(request: Request) { try { const { membership } = await requireRequestMembership(request); const body = await readJsonObject(request); const period = { from: new Date(requiredString(body, "from")), to: new Date(requiredString(body, "to")) }; return json({ period: await closeAccountingPeriod(db, membership.organizationId, membership.id, period) }, 201); } catch (error) { return errorResponse(error); } }
