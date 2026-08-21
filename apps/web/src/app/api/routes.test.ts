import { PrismaClient } from "@prisma/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { keccak256, stringToHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { createSessionToken } from "../../lib/auth/session";
import { ensureOrganizationForWallet } from "../../lib/organizations/service";
import { POST as challengeRoute } from "./auth/challenge/route";
import { POST as logoutRoute } from "./auth/logout/route";
import { POST as verifyRoute } from "./auth/verify/route";
import { GET as currentOrganizationRoute } from "./organizations/current/route";
import { PATCH as receiverWalletRoute } from "./organizations/current/wallet/route";

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:5433/proofpay_test?schema=public";
const db = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
const owner = privateKeyToAccount(keccak256(stringToHex("ProofPay route owner")));

async function cleanDatabase() {
  const [database] = await db.$queryRaw<Array<{ name: string }>>`SELECT current_database() AS name`;
  if (database?.name !== "proofpay_test") throw new Error("Refusing to clean a non-test database");
  await db.$executeRawUnsafe('TRUNCATE TABLE "AuthChallenge", "AuditLog", "Member", "Organization" CASCADE');
}

function setAuthEnvironment() {
  process.env.DATABASE_URL = TEST_DATABASE_URL;
  process.env.AUTH_DOMAIN = "proofpay.test";
  process.env.AUTH_ORIGIN = "https://proofpay.test";
  process.env.AUTH_CHAIN_ID = "11155111";
  process.env.SESSION_SECRET = "proofpay-route-test-session-secret-with-at-least-32-bytes";
}

function jsonRequest(url: string, body: unknown, cookie?: string) {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });
}

async function signIn() {
  const issued = await challengeRoute(
    jsonRequest("https://proofpay.test/api/auth/challenge", { address: owner.address, purpose: "SIGN_IN" }),
  );
  const challenge = (await issued.json()) as { message: string };
  const signature = await owner.signMessage({ message: challenge.message });
  const response = await verifyRoute(
    jsonRequest("https://proofpay.test/api/auth/verify", { address: owner.address, message: challenge.message, signature }),
  );
  const cookie = response.headers.get("set-cookie")?.split(";", 1)[0];
  if (!cookie) throw new Error("Sign-in did not set a cookie");
  return { cookie, response };
}

describe("auth and private routes", () => {
  beforeEach(async () => {
    setAuthEnvironment();
    await cleanDatabase();
  });
  afterAll(() => db.$disconnect());

  it("issues sign-in from immutable server context despite spoofed request host/body config", async () => {
    const response = await challengeRoute(
      new Request("https://attacker.test/api/auth/challenge", {
        method: "POST",
        headers: { "content-type": "application/json", host: "attacker.test" },
        body: JSON.stringify({
          address: owner.address,
          purpose: "SIGN_IN",
          domain: "attacker.test",
          origin: "https://attacker.test",
          chainId: 1,
        }),
      }),
    );
    const body = (await response.json()) as { message: string };

    expect(response.status, JSON.stringify(body)).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.message).toContain("proofpay.test wants you to sign in");
    expect(body.message).toContain("URI: https://proofpay.test");
    expect(body.message).toContain("Chain ID: 11155111");
    expect(body.message).not.toContain("attacker.test");
    await expect(db.authChallenge.findUniqueOrThrow({ where: { message: body.message } })).resolves.toMatchObject({
      domain: "proofpay.test",
      origin: "https://proofpay.test",
      chainId: 11155111n,
    });
  });

  it("verifies SIGN_IN, bootstraps once, and sets the bounded versioned session cookie", async () => {
    const issued = await challengeRoute(
      jsonRequest("https://proofpay.test/api/auth/challenge", { address: owner.address, purpose: "SIGN_IN" }),
    );
    const challenge = (await issued.json()) as { message: string };
    const signature = await owner.signMessage({ message: challenge.message });

    const response = await verifyRoute(
      jsonRequest("https://attacker.test/api/auth/verify", {
        address: owner.address,
        message: challenge.message,
        signature,
        purpose: "CHANGE_RECEIVER_WALLET",
        domain: "attacker.test",
      }),
    );
    const body = (await response.json()) as Record<string, unknown>;
    const cookie = response.headers.get("set-cookie") ?? "";

    expect(response.status, JSON.stringify(body)).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(cookie).toMatch(/^proofpay_session=v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+;/);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Strict");
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain("Max-Age=604800");
    expect(JSON.stringify(body)).not.toMatch(/secret|signature|message|nonce|session/i);
    expect(await db.organization.count()).toBe(1);
    expect(await db.member.count()).toBe(1);
    expect(await db.auditLog.count({ where: { action: "ORGANIZATION_CREATED" } })).toBe(1);

    const replay = await verifyRoute(
      jsonRequest("https://proofpay.test/api/auth/verify", { address: owner.address, message: challenge.message, signature }),
    );
    expect(replay.status).toBe(409);
    expect(replay.headers.get("cache-control")).toBe("no-store");
    expect(await db.organization.count()).toBe(1);
  });

  it("revokes the current session server-side on logout", async () => {
    const { cookie } = await signIn();
    const response = await logoutRoute(jsonRequest("https://proofpay.test/api/auth/logout", {}, cookie));
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");

    const revoked = await currentOrganizationRoute(new Request("https://proofpay.test/api/organizations/current", { headers: { cookie } }));
    expect(revoked.status).toBe(401);
  });

  it("binds receiver challenges to the current membership wallet and applies an owner change", async () => {
    const { cookie } = await signIn();
    const attacker = privateKeyToAccount(keccak256(stringToHex("ProofPay route attacker")));
    const receiver = privateKeyToAccount(keccak256(stringToHex("ProofPay route receiver"))).address;
    const challengeResponse = await challengeRoute(
      jsonRequest(
        "https://attacker.test/api/auth/challenge",
        {
          purpose: "CHANGE_RECEIVER_WALLET",
          nextReceiver: receiver,
          address: attacker.address,
          domain: "attacker.test",
        },
        cookie,
      ),
    );
    const challenge = (await challengeResponse.json()) as { message: string };
    const stored = await db.authChallenge.findUniqueOrThrow({ where: { message: challenge.message } });
    expect(challengeResponse.status).toBe(200);
    expect(stored.address).toBe(owner.address);
    expect(stored.domain).toBe("proofpay.test");
    expect(stored.nextReceiver).toBe(receiver.toLowerCase());

    const signature = await owner.signMessage({ message: challenge.message });
    const receiverB = privateKeyToAccount(keccak256(stringToHex("ProofPay route receiver B"))).address;
    const mismatched = await receiverWalletRoute(
      jsonRequest(
        "https://proofpay.test/api/organizations/current/wallet",
        { receiverAddress: receiverB, message: challenge.message, signature },
        cookie,
      ),
    );
    expect(mismatched.status).toBe(401);
    expect((await db.authChallenge.findUniqueOrThrow({ where: { id: stored.id } })).consumedAt).toBeNull();
    expect(await db.auditLog.count({ where: { action: "RECEIVER_WALLET_CHANGED" } })).toBe(0);

    const changed = await receiverWalletRoute(
      jsonRequest(
        "https://proofpay.test/api/organizations/current/wallet",
        { receiverAddress: receiver.toLowerCase(), message: challenge.message, signature },
        cookie,
      ),
    );
    expect(changed.status).toBe(200);
    expect(changed.headers.get("cache-control")).toBe("no-store");
    expect(await changed.json()).toMatchObject({ organization: { receiverAddress: receiver.toLowerCase() } });
    await expect(db.auditLog.findFirstOrThrow({ where: { action: "RECEIVER_WALLET_CHANGED" } })).resolves.toMatchObject({
      previousValue: owner.address.toLowerCase(),
      nextValue: receiver.toLowerCase(),
    });
  });

  it("reloads current membership role and denies receiver changes after an owner is demoted", async () => {
    const { cookie } = await signIn();
    const membership = await db.member.findUniqueOrThrow({ where: { walletAddressKey: owner.address.toLowerCase() } });
    await db.member.update({ where: { id: membership.id }, data: { role: "OPERATOR" } });

    const current = await currentOrganizationRoute(
      new Request("https://proofpay.test/api/organizations/current", { headers: { cookie } }),
    );
    expect(current.status).toBe(200);
    expect(await current.json()).toMatchObject({ member: { role: "OPERATOR" } });

    const challengeResponse = await challengeRoute(
      jsonRequest(
        "https://proofpay.test/api/auth/challenge",
        { purpose: "CHANGE_RECEIVER_WALLET", nextReceiver: "0x0000000000000000000000000000000000000001" },
        cookie,
      ),
    );
    const challenge = (await challengeResponse.json()) as { message: string };
    const signature = await owner.signMessage({ message: challenge.message });
    const denied = await receiverWalletRoute(
      jsonRequest(
        "https://proofpay.test/api/organizations/current/wallet",
        {
          receiverAddress: "0x0000000000000000000000000000000000000001",
          message: challenge.message,
          signature,
        },
        cookie,
      ),
    );
    expect(denied.status).toBe(403);
    expect(denied.headers.get("cache-control")).toBe("no-store");
    expect((await db.authChallenge.findUniqueOrThrow({ where: { message: challenge.message } })).consumedAt).toBeNull();
    expect(await db.auditLog.count({ where: { action: "RECEIVER_WALLET_CHANGED" } })).toBe(0);
  });

  it("rejects a cross-tenant signed cookie against the member/organization/wallet tuple", async () => {
    const membership = await ensureOrganizationForWallet(db, owner.address);
    const other = privateKeyToAccount(keccak256(stringToHex("ProofPay route other tenant")));
    const otherMembership = await ensureOrganizationForWallet(db, other.address);
    const issuedAt = Math.floor(Date.now() / 1_000);
    const token = createSessionToken(
      {
        walletAddress: membership.walletAddress as `0x${string}`,
        organizationId: otherMembership.organizationId,
        memberId: membership.id,
        role: "OWNER",
        sessionVersion: membership.sessionVersion,
        issuedAt,
        expiresAt: issuedAt + 3600,
      },
      process.env.SESSION_SECRET!,
    );
    const response = await currentOrganizationRoute(
      new Request("https://proofpay.test/api/organizations/current", {
        headers: { cookie: `proofpay_session=${token}` },
      }),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: "Unauthorized" });
  });

  it("returns deterministic no-store validation/auth errors without internals", async () => {
    const malformed = await challengeRoute(
      new Request("https://proofpay.test/api/auth/challenge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{",
      }),
    );
    expect(malformed.status).toBe(400);
    expect(malformed.headers.get("cache-control")).toBe("no-store");
    expect(await malformed.json()).toEqual({ error: "Invalid JSON" });

    const missingSession = await currentOrganizationRoute(
      new Request("https://proofpay.test/api/organizations/current"),
    );
    expect(missingSession.status).toBe(401);
    expect(await missingSession.json()).toEqual({ error: "Unauthorized" });

    const badVerify = await verifyRoute(
      jsonRequest("https://proofpay.test/api/auth/verify", {
        address: owner.address,
        message: "not a challenge",
        signature: "0x12",
      }),
    );
    expect(badVerify.status).toBe(400);
    expect(await badVerify.json()).toEqual({ error: "Invalid request" });

    process.env.SESSION_SECRET = "short";
    const badConfig = await challengeRoute(
      jsonRequest("https://proofpay.test/api/auth/challenge", { address: owner.address, purpose: "SIGN_IN" }),
    );
    expect(badConfig.status).toBe(500);
    expect(badConfig.headers.get("cache-control")).toBe("no-store");
    expect(await badConfig.json()).toEqual({ error: "Internal server error" });
    expect(await db.authChallenge.count()).toBe(0);
  });

  it("replaces a recent challenge for the same normalized wallet", async () => {
    const first = await challengeRoute(
      jsonRequest("https://proofpay.test/api/auth/challenge", { address: owner.address, purpose: "SIGN_IN" }),
    );
    const replacement = await challengeRoute(
      jsonRequest("https://proofpay.test/api/auth/challenge", {
        address: owner.address.toLowerCase(),
        purpose: "SIGN_IN",
      }),
    );

    expect(first.status).toBe(200);
    expect(replacement.status).toBe(200);
    const firstMessage = (await first.json() as { message: string }).message;
    const replacementMessage = (await replacement.json() as { message: string }).message;
    expect(replacementMessage).not.toBe(firstMessage);
    await expect(db.authChallenge.findUnique({ where: { message: firstMessage } })).resolves.toBeNull();
    await expect(db.authChallenge.findUnique({ where: { message: replacementMessage } })).resolves.not.toBeNull();
    expect(await db.authChallenge.count()).toBe(1);
  });

  it("validates receiver challenge/session and wallet request fields as 400/401", async () => {
    const unauthenticatedChallenge = await challengeRoute(
      jsonRequest("https://proofpay.test/api/auth/challenge", { purpose: "CHANGE_RECEIVER_WALLET" }),
    );
    expect(unauthenticatedChallenge.status).toBe(401);
    expect(unauthenticatedChallenge.headers.get("cache-control")).toBe("no-store");

    const { cookie } = await signIn();
    const malformedSignature = await receiverWalletRoute(
      jsonRequest(
        "https://proofpay.test/api/organizations/current/wallet",
        { receiverAddress: owner.address, message: "message", signature: "0x12" },
        cookie,
      ),
    );
    expect(malformedSignature.status).toBe(400);
    expect(malformedSignature.headers.get("cache-control")).toBe("no-store");

    const malformedReceiver = await receiverWalletRoute(
      jsonRequest(
        "https://proofpay.test/api/organizations/current/wallet",
        { receiverAddress: "0x1234", message: "message", signature: `0x${"11".repeat(65)}` },
        cookie,
      ),
    );
    expect(malformedReceiver.status).toBe(400);
    expect(await malformedReceiver.json()).toEqual({ error: "Invalid request" });
    expect(await db.auditLog.count({ where: { action: "RECEIVER_WALLET_CHANGED" } })).toBe(0);
  });

  it("consumes a valid sign-in but leaves no partial organization when bootstrap fails", async () => {
    const issued = await challengeRoute(
      jsonRequest("https://proofpay.test/api/auth/challenge", { address: owner.address, purpose: "SIGN_IN" }),
    );
    const challenge = (await issued.json()) as { message: string };
    const signature = await owner.signMessage({ message: challenge.message });
    await db.$executeRawUnsafe(`
      CREATE FUNCTION fail_organization_audit() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW."action" = 'ORGANIZATION_CREATED' THEN
          RAISE EXCEPTION 'forced bootstrap audit failure';
        END IF;
        RETURN NEW;
      END $$
    `);
    await db.$executeRawUnsafe(`
      CREATE TRIGGER fail_organization_audit_trigger BEFORE INSERT ON "AuditLog"
      FOR EACH ROW EXECUTE FUNCTION fail_organization_audit()
    `);

    let response: Response;
    try {
      response = await verifyRoute(
        jsonRequest("https://proofpay.test/api/auth/verify", {
          address: owner.address,
          message: challenge.message,
          signature,
        }),
      );
    } finally {
      await db.$executeRawUnsafe('DROP TRIGGER fail_organization_audit_trigger ON "AuditLog"');
      await db.$executeRawUnsafe("DROP FUNCTION fail_organization_audit()");
    }

    expect(response!.status).toBe(500);
    expect(response!.headers.get("cache-control")).toBe("no-store");
    expect((await db.authChallenge.findUniqueOrThrow({ where: { message: challenge.message } })).consumedAt).not.toBeNull();
    expect(await db.organization.count()).toBe(0);
    expect(await db.member.count()).toBe(0);
    expect(await db.auditLog.count()).toBe(0);
  });
});
