import { canonicalizeAddress } from "../../../../../lib/auth/challenge";
import { requireRequestMembership } from "../../../../../lib/auth/request";
import { db } from "../../../../../lib/db";
import { errorResponse, HttpError, json, readJsonObject, requiredString } from "../../../../../lib/http";
import { changeReceiverWallet } from "../../../../../lib/organizations/service";

export async function PATCH(request: Request) {
  try {
    const body = await readJsonObject(request);
    const { config, session } = await requireRequestMembership(request);
    const signature = requiredString(body, "signature");
    if (!/^0x[0-9a-fA-F]{130}$/.test(signature)) throw new HttpError(400, "Invalid request");
    let receiverAddress: string;
    try {
      receiverAddress = canonicalizeAddress(requiredString(body, "receiverAddress"));
    } catch {
      throw new HttpError(400, "Invalid request");
    }
    const organization = await changeReceiverWallet(db, config.context, session, {
      receiverAddress,
      message: requiredString(body, "message"),
      signature: signature as `0x${string}`,
    });
    return json({
      organization: {
        id: organization.id,
        name: organization.name,
        receiverAddress: organization.receiverAddress,
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
