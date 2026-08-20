import type { ChallengeContext } from "./challenge";

export type AuthConfig = { context: ChallengeContext; sessionSecret: string };

function required(name: "AUTH_DOMAIN" | "AUTH_ORIGIN" | "AUTH_CHAIN_ID" | "SESSION_SECRET") {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}

export function readAuthConfig(): AuthConfig {
  const domain = required("AUTH_DOMAIN");
  const origin = required("AUTH_ORIGIN");
  const chainId = Number(required("AUTH_CHAIN_ID"));
  const sessionSecret = required("SESSION_SECRET");
  const url = new URL(origin);
  if (url.origin !== origin || url.host.toLowerCase() !== domain.toLowerCase()) throw new Error("Invalid auth context");
  if (!Number.isSafeInteger(chainId) || chainId <= 0) throw new Error("Invalid auth context");
  if (Buffer.byteLength(sessionSecret, "utf8") < 32) throw new Error("Invalid session secret");
  return Object.freeze({ context: Object.freeze({ domain, origin, chainId }), sessionSecret });
}
