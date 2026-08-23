const NO_STORE = { "cache-control": "no-store", "content-type": "application/json; charset=utf-8" };

export class HttpError extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 409,
    message: string,
  ) {
    super(message);
  }
}

export function json(data: unknown, status = 200, headers?: HeadersInit) {
  return new Response(JSON.stringify(data), { status, headers: { ...NO_STORE, ...headers } });
}

export async function readJsonObject(request: Request) {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new HttpError(400, "Invalid request");
  return value as Record<string, unknown>;
}

export function requiredString(body: Record<string, unknown>, key: string) {
  const value = body[key];
  if (typeof value !== "string" || !value) throw new HttpError(400, "Invalid request");
  return value;
}

export function requiredUint(body: Record<string, unknown>, key: string) {
  const value = requiredString(body, key);
  if (!/^\d+$/.test(value)) throw new HttpError(400, "Invalid request");
  return BigInt(value);
}

export function requiredSourceToken(body: Record<string, unknown>) {
  const token = requiredString(body, "token");
  const supported = process.env.SOURCE_USDC_ADDRESS;
  if (!supported || token.toLowerCase() !== supported.toLowerCase()) throw new HttpError(400, "Unsupported token");
  return token;
}

export function requiredSourceChainKey(body: Record<string, unknown>) {
  const chainKey = requiredUint(body, "sourceChainKey");
  if (!process.env.SOURCE_CHAIN_KEY || chainKey !== BigInt(process.env.SOURCE_CHAIN_KEY)) throw new HttpError(400, "Unsupported source chain");
  return chainKey;
}

export function errorResponse(error: unknown) {
  if (error instanceof HttpError) return json({ error: error.message }, error.status);
  const message = error instanceof Error ? error.message : "";
  if (message === "Forbidden") return json({ error: "Forbidden" }, 403);
  if (message === "Creditcoin relayer is not configured") return json({ error: message, hint: "Missing CREDITCOIN_RPC_URL / CREDO_SETTLEMENT_ADDRESS / relayer key / CHAIN_ID in the deployment environment" }, 500);
  if (message === "Invalid relayer private key format") return json({ error: "Creditcoin relayer key is malformed", hint: "Fix CREDITCOIN_RELAYER_PRIVATE_KEY (64 hex chars, with or without 0x prefix) in the deployment environment" }, 500);
  if ((message.startsWith("Invalid ") && message !== "Invalid auth context" && message !== "Invalid session secret") || message === "Invoice not found" || message === "Pay run not found") return json({ error: message }, 400);
  if (message.includes("conflict") || message.includes("cannot") || message.includes("already") || message.includes("reverted") || message.includes("requires") || message.includes("exceeds") || message.includes("unverified") || message.includes("prevent closing") || message.includes("period is closed") || message.includes("period overlaps") || message === "Invoice expired") {
    return json({ error: message }, 409);
  }
  if (message === "Challenge already used" || message === "Receiver wallet unchanged" || message === "Receiver wallet changed concurrently") {
    return json({ error: message }, 409);
  }
  if (
    message === "Unauthorized" ||
    message === "Invalid session token" ||
    message === "Session expired" ||
    message === "Invalid challenge" ||
    message === "Invalid wallet signature" ||
    message === "Challenge expired" ||
    message === "Challenge address mismatch" ||
    message === "Challenge purpose mismatch" ||
    message === "Challenge target mismatch" ||
    message === "Challenge context mismatch" ||
    message === "Invalid challenge metadata"
  ) {
    return json({ error: "Unauthorized" }, 401);
  }
  return json({ error: "Internal server error" }, 500);
}
