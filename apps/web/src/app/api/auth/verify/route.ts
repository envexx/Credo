import { canonicalizeAddress, verifyChallenge } from "../../../../lib/auth/challenge";
import { readAuthConfig } from "../../../../lib/auth/config";
import { SESSION_MAX_AGE_SECONDS, sessionCookie } from "../../../../lib/auth/request";
import { createSessionToken } from "../../../../lib/auth/session";
import { db } from "../../../../lib/db";
import { errorResponse, HttpError, json, readJsonObject, requiredString } from "../../../../lib/http";
import { ensureOrganizationForWallet } from "../../../../lib/organizations/service";

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const message = requiredString(body, "message");
    const signature = requiredString(body, "signature");
    if (!/^0x[0-9a-fA-F]{130}$/.test(signature)) throw new HttpError(400, "Invalid request");
    let address: ReturnType<typeof canonicalizeAddress>;
    try {
      address = canonicalizeAddress(requiredString(body, "address"));
    } catch {
      throw new HttpError(400, "Invalid request");
    }
    const config = readAuthConfig();
    await verifyChallenge(
      db,
      config.context,
      { address, message, purpose: "SIGN_IN", signature: signature as `0x${string}` },
    );
    const membership = await ensureOrganizationForWallet(db, address);
    const issuedAt = Math.floor(Date.now() / 1_000);
    const token = createSessionToken(
      {
        walletAddress: address,
        organizationId: membership.organizationId,
        memberId: membership.id,
        role: membership.role,
        sessionVersion: membership.sessionVersion,
        issuedAt,
        expiresAt: issuedAt + SESSION_MAX_AGE_SECONDS,
      },
      config.sessionSecret,
    );
    return json(
      {
        organization: {
          id: membership.organization.id,
          name: membership.organization.name,
          receiverAddress: membership.organization.receiverAddress,
        },
        member: { id: membership.id, walletAddress: membership.walletAddress, role: membership.role },
      },
      200,
      { "set-cookie": sessionCookie(token, config.context.origin.startsWith("https://")) },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
