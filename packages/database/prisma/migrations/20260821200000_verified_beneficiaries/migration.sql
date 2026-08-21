ALTER TYPE "AuditAction" ADD VALUE 'BENEFICIARY_ADDED';
ALTER TYPE "AuditAction" ADD VALUE 'BENEFICIARY_VERIFIED';
ALTER TABLE "Wallet" ADD COLUMN "verifiedAt" TIMESTAMP(3), ADD COLUMN "verifiedByMemberId" TEXT;
ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_verifier_tenant_fkey" FOREIGN KEY ("verifiedByMemberId", "organizationId") REFERENCES "Member"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
