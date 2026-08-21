import type { SessionPayload } from "./session";
import { readSession } from "./session";
import { readAuthConfig } from "./config";
import { db } from "../db";
import { requireCurrentMembership } from "../organizations/service";

export const SESSION_COOKIE = "proofpay_session";
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

function cookieValue(request: Request) {
  const values = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${SESSION_COOKIE}=`))
    .map((part) => part.slice(SESSION_COOKIE.length + 1));
  if (values.length !== 1 || !values[0]) throw new Error("Unauthorized");
  return values[0];
}

export async function requireRequestMembership(request: Request, now = new Date()) {
  const config = readAuthConfig();
  let session: SessionPayload;
  try {
    session = readSession(cookieValue(request), config.sessionSecret, now);
  } catch {
    throw new Error("Unauthorized");
  }
  return { config, session, membership: await requireCurrentMembership(db, session) };
}

export function sessionCookie(token: string, secure = true) {
  return `${SESSION_COOKIE}=${token}; HttpOnly; ${secure ? "Secure; " : ""}SameSite=Strict; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}`;
}

export function clearSessionCookie(secure = true) {
  return `${SESSION_COOKIE}=; HttpOnly; ${secure ? "Secure; " : ""}SameSite=Strict; Path=/; Max-Age=0`;
}
