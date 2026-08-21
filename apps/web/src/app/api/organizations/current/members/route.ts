import { SESSION_ROLES, type SessionRole } from "../../../../../lib/auth/session";
import { requireRequestMembership } from "../../../../../lib/auth/request";
import { db } from "../../../../../lib/db";
import { errorResponse, HttpError, json, readJsonObject, requiredString } from "../../../../../lib/http";
import { addMember, changeMemberRole, listMembers } from "../../../../../lib/organizations/service";

const role = (value: string) => {
  if (!SESSION_ROLES.includes(value as SessionRole)) throw new HttpError(400, "Invalid member role");
  return value as SessionRole;
};

export async function GET(request: Request) {
  try { const { membership } = await requireRequestMembership(request); return json({ members: await listMembers(db, membership.organizationId) }); }
  catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try { const { membership } = await requireRequestMembership(request); const body = await readJsonObject(request); return json({ member: await addMember(db, membership.id, membership.organizationId, requiredString(body, "walletAddress"), role(requiredString(body, "role"))) }, 201); }
  catch (error) { return errorResponse(error); }
}

export async function PATCH(request: Request) {
  try { const { membership } = await requireRequestMembership(request); const body = await readJsonObject(request); return json({ member: await changeMemberRole(db, membership.id, membership.organizationId, requiredString(body, "memberId"), role(requiredString(body, "role"))) }); }
  catch (error) { return errorResponse(error); }
}
