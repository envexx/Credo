import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getAddress, keccak256, stringToHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { createSessionToken, readSession } from "./session";

const secret = "proofpay-test-session-secret-that-is-at-least-32-bytes";
const now = new Date("2026-08-20T10:00:00.000Z");
const payload = {
  walletAddress: getAddress("0x0000000000000000000000000000000000000001"),
  organizationId: "organization-1",
  memberId: "member-1",
  role: "OWNER" as const,
  sessionVersion: 0,
  issuedAt: Math.floor(now.getTime() / 1_000),
  expiresAt: Math.floor(now.getTime() / 1_000) + 3_600,
};

function signed(value: unknown, version = "v1") {
  const body = Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
  const mac = createHmac("sha256", secret).update(`${version}.${body}`).digest("base64url");
  return `${version}.${body}.${mac}`;
}

describe("auth sessions", () => {
  it("round-trips only the versioned authentication claims", () => {
    const token = createSessionToken(payload, secret);

    expect(token).toMatch(/^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
    expect(readSession(token, secret, now)).toEqual(payload);
    expect(Object.keys(JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString("utf8"))).sort()).toEqual(
      ["expiresAt", "issuedAt", "memberId", "organizationId", "role", "sessionVersion", "walletAddress"],
    );
  });

  it("rejects body and MAC tampering", () => {
    const [version, body, mac] = createSessionToken(payload, secret).split(".") as [string, string, string];
    const changedBody = `${body.slice(0, -1)}${body.endsWith("A") ? "B" : "A"}`;
    const changedMac = `${mac.slice(0, -1)}${mac.endsWith("A") ? "B" : "A"}`;

    expect(() => readSession(`${version}.${changedBody}.${mac}`, secret, now)).toThrow("Invalid session token");
    expect(() => readSession(`${version}.${body}.${changedMac}`, secret, now)).toThrow("Invalid session token");
  });

  it("rejects malformed Base64, JSON, and token versions", () => {
    expect(() => readSession("v1.***.***", secret, now)).toThrow("Invalid session token");
    const malformedBody = Buffer.from("not-json", "utf8").toString("base64url");
    const malformedMac = createHmac("sha256", secret).update(`v1.${malformedBody}`).digest("base64url");
    expect(() => readSession(`v1.${malformedBody}.${malformedMac}`, secret, now)).toThrow("Invalid session token");
    expect(() => readSession(signed(payload, "v2"), secret, now)).toThrow("Invalid session token");
    expect(() => readSession("", secret, now)).toThrow("Invalid session token");
  });

  it("rejects malformed claims and roles even when correctly signed", () => {
    expect(() => readSession(signed({ ...payload, role: "OPERATOR" }), secret, now)).toThrow("Invalid session token");
    expect(() => readSession(signed({ ...payload, extra: true }), secret, now)).toThrow("Invalid session token");
    expect(() => readSession(signed({ ...payload, issuedAt: payload.issuedAt + 0.5 }), secret, now)).toThrow(
      "Invalid session token",
    );
    const account = privateKeyToAccount(keccak256(stringToHex("ProofPay deterministic session test account")));
    expect(() => readSession(signed({ ...payload, walletAddress: account.address.toLowerCase() }), secret, now)).toThrow(
      "Invalid session token",
    );
  });

  it("rejects expiration and issuance beyond the clock tolerance", () => {
    expect(() => readSession(signed({ ...payload, expiresAt: payload.issuedAt }), secret, now)).toThrow(
      "Invalid session token",
    );
    expect(() =>
      readSession(signed({ ...payload, issuedAt: payload.issuedAt + 31, expiresAt: payload.expiresAt + 31 }), secret, now),
    ).toThrow("Session issued in the future");
    expect(() =>
      readSession(
        signed({ ...payload, issuedAt: payload.issuedAt - 3_600, expiresAt: payload.issuedAt }),
        secret,
        now,
      ),
    ).toThrow("Session expired");
    expect(
      readSession(
        signed({ ...payload, issuedAt: payload.issuedAt + 30, expiresAt: payload.expiresAt + 30 }),
        secret,
        now,
      ),
    ).toMatchObject({ issuedAt: payload.issuedAt + 30 });
  });

  it("rejects empty and short secrets", () => {
    expect(() => createSessionToken(payload, "")).toThrow("Session secret must be at least 32 bytes");
    expect(() => createSessionToken(payload, "too-short")).toThrow("Session secret must be at least 32 bytes");
    const token = createSessionToken(payload, secret);
    expect(() => readSession(token, "too-short", now)).toThrow("Session secret must be at least 32 bytes");
  });
});
