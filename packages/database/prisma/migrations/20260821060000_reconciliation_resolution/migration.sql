ALTER TYPE "AuditAction" ADD VALUE 'RECONCILIATION_RESOLVED';

ALTER TABLE "ReconciliationException" ADD COLUMN "resolutionNote" TEXT;
ALTER TABLE "ReconciliationException" ADD CONSTRAINT "ReconciliationException_resolution_check"
CHECK (("resolvedAt" IS NULL AND "resolutionNote" IS NULL) OR ("resolvedAt" IS NOT NULL AND length(trim("resolutionNote")) > 0));
