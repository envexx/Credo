CREATE TYPE "MemberRole" AS ENUM ('OWNER', 'OPERATOR', 'VIEWER');
CREATE TYPE "AuthChallengePurpose" AS ENUM ('SIGN_IN', 'CHANGE_RECEIVER_WALLET');
CREATE TYPE "AuditAction" AS ENUM ('ORGANIZATION_CREATED', 'RECEIVER_WALLET_CHANGED');

CREATE TABLE "Member" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "walletAddress" TEXT NOT NULL,
    "role" "MemberRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Member_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuthChallenge" (
    "id" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "purpose" "AuthChallengePurpose" NOT NULL,
    "domain" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "chainId" BIGINT NOT NULL,
    "message" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    CONSTRAINT "AuthChallenge_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "actorMemberId" TEXT NOT NULL,
    "action" "AuditAction" NOT NULL,
    "previousValue" TEXT,
    "nextValue" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Member_walletAddress_key" ON "Member"("walletAddress");
CREATE INDEX "Member_organizationId_idx" ON "Member"("organizationId");
CREATE UNIQUE INDEX "Member_tenant_key" ON "Member"("id", "organizationId");
CREATE UNIQUE INDEX "AuthChallenge_nonce_key" ON "AuthChallenge"("nonce");
CREATE UNIQUE INDEX "AuthChallenge_message_key" ON "AuthChallenge"("message");
CREATE INDEX "AuthChallenge_address_purpose_expiresAt_idx" ON "AuthChallenge"("address", "purpose", "expiresAt");
CREATE INDEX "AuditLog_organizationId_createdAt_idx" ON "AuditLog"("organizationId", "createdAt");
CREATE INDEX "AuditLog_actorMemberId_idx" ON "AuditLog"("actorMemberId");

ALTER TABLE "Member" ADD CONSTRAINT "Member_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actor_tenant_fkey"
FOREIGN KEY ("actorMemberId", "organizationId") REFERENCES "Member"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
