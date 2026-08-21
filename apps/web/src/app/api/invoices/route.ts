import { requireCapability } from "../../../lib/auth/authorize";
import { requireRequestMembership } from "../../../lib/auth/request";
import { db } from "../../../lib/db";
import { errorResponse, json, readJsonObject, requiredSourceToken, requiredString, requiredUint } from "../../../lib/http";
import { createInvoice } from "../../../lib/invoices/service";

const view = <T extends { amountAtomic: bigint }>(invoice: T) => ({ ...invoice, amountAtomic: invoice.amountAtomic.toString() });

export async function GET(request: Request) {
  try {
    const { membership } = await requireRequestMembership(request);
    const invoices = await db.invoice.findMany({ where: { organizationId: membership.organizationId }, orderBy: { createdAt: "desc" } });
    return json({ invoices: invoices.map(view) });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    const { membership } = await requireRequestMembership(request);
    requireCapability(membership, "MANAGE_PAYMENTS");
    const body = await readJsonObject(request);
    const invoice = await createInvoice(db, {
      organizationId: membership.organizationId,
      counterpartyId: typeof body.counterpartyId === "string" ? body.counterpartyId : null,
      token: requiredSourceToken(body),
      receiver: requiredString(body, "receiver"),
      amountAtomic: requiredUint(body, "amountAtomic"),
      expiresAt: new Date(requiredString(body, "expiresAt")),
    }, requiredString(body, "idempotencyKey"));
    return json({ invoice: view(invoice) }, 201);
  } catch (error) { return errorResponse(error); }
}
