ALTER TYPE "AuditAction" ADD VALUE 'RECONCILIATION_RESOLUTION_APPROVED';

CREATE TABLE "ReconciliationExceptionApproval" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "exceptionId" TEXT NOT NULL,
  "memberId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ReconciliationExceptionApproval_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ReconciliationExceptionApproval_exceptionId_memberId_key"
  ON "ReconciliationExceptionApproval"("exceptionId", "memberId");
CREATE UNIQUE INDEX "Exception_tenant_key"
  ON "ReconciliationException"("id", "organizationId");
CREATE INDEX "ReconciliationExceptionApproval_organizationId_createdAt_idx"
  ON "ReconciliationExceptionApproval"("organizationId", "createdAt");

ALTER TABLE "ReconciliationExceptionApproval"
  ADD CONSTRAINT "ExceptionApproval_exception_tenant_fkey"
  FOREIGN KEY ("exceptionId", "organizationId")
  REFERENCES "ReconciliationException"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReconciliationExceptionApproval"
  ADD CONSTRAINT "ExceptionApproval_member_tenant_fkey"
  FOREIGN KEY ("memberId", "organizationId")
  REFERENCES "Member"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
