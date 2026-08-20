import { requireRequestMembership } from "../../../lib/auth/request";
import { db } from "../../../lib/db";
import { errorResponse, json } from "../../../lib/http";
import { buildPeriodReport, listLedger, reportCsv } from "../../../lib/reports/service";

const serialize = (value: unknown): unknown => typeof value === "bigint" ? value.toString() : Array.isArray(value) ? value.map(serialize) : value instanceof Date ? value.toISOString() : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serialize(item)])) : value;

export async function GET(request: Request) { try { const { membership } = await requireRequestMembership(request); const url = new URL(request.url), period = { from: new Date(url.searchParams.get("from") ?? ""), to: new Date(url.searchParams.get("to") ?? "") }, format = url.searchParams.get("format") ?? "summary"; if (format === "csv") return new Response(reportCsv(await listLedger(db, membership.organizationId, period)), { headers: { "cache-control": "no-store", "content-disposition": "attachment; filename=proofpay-report.csv", "content-type": "text/csv; charset=utf-8" } }); if (format === "ledger") return json({ entries: serialize(await listLedger(db, membership.organizationId, period)) }); return json(serialize(await buildPeriodReport(db, membership.organizationId, period))); } catch (error) { return errorResponse(error); } }
