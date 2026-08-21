ALTER TYPE "AuditAction" ADD VALUE 'PAYMENT_POLICY_CHANGED';
ALTER TYPE "AuditAction" ADD VALUE 'PAY_RUN_APPROVAL_RECORDED';

ALTER TABLE "Organization"
  ADD COLUMN "approvalQuorum" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "maxPayRunAmountAtomic" BIGINT;

ALTER TABLE "Organization" ADD CONSTRAINT "Organization_approvalQuorum_check" CHECK ("approvalQuorum" BETWEEN 1 AND 10);
ALTER TABLE "Organization" ADD CONSTRAINT "Organization_maxPayRunAmountAtomic_check" CHECK ("maxPayRunAmountAtomic" IS NULL OR "maxPayRunAmountAtomic" > 0);

CREATE TABLE "PayRunApproval" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "payRunId" TEXT NOT NULL,
  "memberId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PayRunApproval_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PayRunApproval_payRunId_memberId_key" ON "PayRunApproval"("payRunId", "memberId");
CREATE INDEX "PayRunApproval_organizationId_createdAt_idx" ON "PayRunApproval"("organizationId", "createdAt");
ALTER TABLE "PayRunApproval" ADD CONSTRAINT "PayRunApproval_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayRunApproval" ADD CONSTRAINT "PayRunApproval_payrun_tenant_fkey" FOREIGN KEY ("payRunId", "organizationId") REFERENCES "PayRun"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayRunApproval" ADD CONSTRAINT "PayRunApproval_member_tenant_fkey" FOREIGN KEY ("memberId", "organizationId") REFERENCES "Member"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
