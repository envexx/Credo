import { createHmac, timingSafeEqual } from "node:crypto";
import { getAddress, type Address } from "viem";

export const SESSION_ROLES = ["OWNER", "ADMIN", "APPROVER", "ACCOUNTANT", "VIEWER"] as const;
export type SessionRole = (typeof SESSION_ROLES)[number];

export type SessionPayload = {
  walletAddress: Address;
  organizationId: string;
  memberId: string;
  role: SessionRole;
  sessionVersion: number;
  issuedAt: number;
  expiresAt: number;
};

const VERSION = "v1";
const MIN_SECRET_BYTES = 32;
const CLOCK_TOLERANCE_SECONDS = 30;
const PAYLOAD_KEYS = ["expiresAt", "issuedAt", "memberId", "organizationId", "role", "sessionVersion", "walletAddress"];

function requireSecret(secret: string) {
  if (Buffer.byteLength(secret, "utf8") < MIN_SECRET_BYTES) {
    throw new Error("Session secret must be at least 32 bytes");
  }
}

function sign(body: string, secret: string) {
  return createHmac("sha256", secret).update(`${VERSION}.${body}`).digest();
}

function decodeBase64Url(value: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("Invalid session token");
  const decoded = Buffer.from(value, "base64url");
  if (decoded.toString("base64url") !== value) throw new Error("Invalid session token");
  return decoded;
}

function validatePayload(value: unknown): SessionPayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid session token");
  const payload = value as Record<string, unknown>;
  if (Object.keys(payload).sort().join() !== PAYLOAD_KEYS.join()) throw new Error("Invalid session token");
  if (
    typeof payload.organizationId !== "string" ||
    !payload.organizationId.trim() ||
    typeof payload.memberId !== "string" ||
    !payload.memberId.trim() ||
    typeof payload.role !== "string" ||
    !SESSION_ROLES.includes(payload.role as SessionRole) ||
    !Number.isInteger(payload.sessionVersion) ||
    (payload.sessionVersion as number) < 0 ||
    !Number.isInteger(payload.issuedAt) ||
    !Number.isInteger(payload.expiresAt) ||
    (payload.issuedAt as number) < 0 ||
    (payload.expiresAt as number) <= (payload.issuedAt as number)
  ) {
    throw new Error("Invalid session token");
  }

  let walletAddress: Address;
  try {
    walletAddress = getAddress(payload.walletAddress as string);
  } catch {
    throw new Error("Invalid session token");
  }
  if (walletAddress !== payload.walletAddress) throw new Error("Invalid session token");

  return {
    walletAddress,
    organizationId: payload.organizationId,
    memberId: payload.memberId,
    role: payload.role as SessionRole,
    sessionVersion: payload.sessionVersion as number,
    issuedAt: payload.issuedAt as number,
    expiresAt: payload.expiresAt as number,
  };
}

export function createSessionToken(payload: SessionPayload, secret: string) {
  requireSecret(secret);
  const normalized = validatePayload({ ...payload, walletAddress: getAddress(payload.walletAddress) });
  const body = Buffer.from(JSON.stringify(normalized), "utf8").toString("base64url");
  return `${VERSION}.${body}.${sign(body, secret).toString("base64url")}`;
}

export function readSession(token: string, secret: string, now = new Date()) {
  requireSecret(secret);
  const [version, body, encodedMac, extra] = token.split(".");
  if (version !== VERSION || !body || !encodedMac || extra !== undefined) throw new Error("Invalid session token");

  const actualMac = decodeBase64Url(encodedMac);
  const expectedMac = sign(body, secret);
  if (actualMac.length !== expectedMac.length || !timingSafeEqual(actualMac, expectedMac)) {
    throw new Error("Invalid session token");
  }

  let decoded: unknown;
  try {
    decoded = JSON.parse(decodeBase64Url(body).toString("utf8"));
  } catch {
    throw new Error("Invalid session token");
  }
  const payload = validatePayload(decoded);
  const nowSeconds = Math.floor(now.getTime() / 1_000);
  if (!Number.isFinite(nowSeconds)) throw new Error("Invalid session clock");
  if (payload.issuedAt > nowSeconds + CLOCK_TOLERANCE_SECONDS) throw new Error("Session issued in the future");
  if (payload.expiresAt <= nowSeconds) throw new Error("Session expired");
  return payload;
}
