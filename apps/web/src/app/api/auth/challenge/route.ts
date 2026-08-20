import { canonicalizeAddress, issueChallenge } from "../../../../lib/auth/challenge";
import { readAuthConfig } from "../../../../lib/auth/config";
import { requireRequestMembership } from "../../../../lib/auth/request";
import { db } from "../../../../lib/db";
import { errorResponse, HttpError, json, readJsonObject, requiredString } from "../../../../lib/http";

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const purpose = requiredString(body, "purpose");
    if (purpose !== "SIGN_IN" && purpose !== "CHANGE_RECEIVER_WALLET") throw new HttpError(400, "Invalid request");
    let address: string;
    let nextReceiver: string | undefined;
    if (purpose === "SIGN_IN") {
      try {
        address = canonicalizeAddress(requiredString(body, "address"));
      } catch (error) {
        if (error instanceof HttpError) throw error;
        throw new HttpError(400, "Invalid request");
      }
    } else {
      address = (await requireRequestMembership(request)).membership.walletAddress;
      try {
        nextReceiver = canonicalizeAddress(requiredString(body, "nextReceiver")).toLowerCase();
      } catch (error) {
        if (error instanceof HttpError) throw error;
        throw new HttpError(400, "Invalid request");
      }
    }
    const challenge = await issueChallenge(
      db,
      readAuthConfig().context,
      { address, purpose, nextReceiver },
    );
    return json({ message: challenge.message, expiresAt: challenge.expiresAt.toISOString() });
  } catch (error) {
    return errorResponse(error);
  }
}
