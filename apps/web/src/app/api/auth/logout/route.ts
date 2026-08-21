import { clearSessionCookie, requireRequestMembership } from "../../../../lib/auth/request";
import { db } from "../../../../lib/db";
import { errorResponse, json } from "../../../../lib/http";

export async function POST(request: Request) {
  try {
    const { config, membership } = await requireRequestMembership(request);
    await db.member.updateMany({
      where: { id: membership.id, organizationId: membership.organizationId, sessionVersion: membership.sessionVersion },
      data: { sessionVersion: { increment: 1 } },
    });
    return json({ revoked: true }, 200, { "set-cookie": clearSessionCookie(config.context.origin.startsWith("https://")) });
  } catch (error) {
    return errorResponse(error);
  }
}
