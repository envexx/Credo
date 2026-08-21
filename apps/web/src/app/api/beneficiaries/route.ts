import { requireRequestMembership } from "../../../lib/auth/request";
import { addBeneficiary, listBeneficiaries, verifyBeneficiary } from "../../../lib/beneficiaries/service";
import { db } from "../../../lib/db";
import { errorResponse, json, readJsonObject, requiredString, requiredUint } from "../../../lib/http";

const output = (wallet: Awaited<ReturnType<typeof listBeneficiaries>>[number]) => ({ ...wallet, chainKey: wallet.chainKey.toString() });
export async function GET(request: Request) { try { const { membership } = await requireRequestMembership(request); return json({ beneficiaries: (await listBeneficiaries(db, membership.organizationId)).map(output) }); } catch (error) { return errorResponse(error); } }
export async function POST(request: Request) { try { const { membership } = await requireRequestMembership(request); const body = await readJsonObject(request); const wallet = await addBeneficiary(db, membership.id, membership.organizationId, requiredString(body, "name"), requiredUint(body, "chainKey"), requiredString(body, "address")); return json({ beneficiary: output(wallet) }, 201); } catch (error) { return errorResponse(error); } }
export async function PATCH(request: Request) { try { const { membership } = await requireRequestMembership(request); const body = await readJsonObject(request); const wallet = await verifyBeneficiary(db, membership.id, membership.organizationId, requiredString(body, "walletId")); return json({ beneficiary: { ...wallet, chainKey: wallet.chainKey.toString() } }); } catch (error) { return errorResponse(error); } }
