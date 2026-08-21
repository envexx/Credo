ALTER TYPE "AuditAction" ADD VALUE 'PERIOD_CLOSED';

CREATE TABLE "AccountingPeriod" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "periodStart" TIMESTAMP(3) NOT NULL,
  "periodEnd" TIMESTAMP(3) NOT NULL,
  "closedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closedByMemberId" TEXT NOT NULL,
  CONSTRAINT "AccountingPeriod_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AccountingPeriod_valid_range" CHECK ("periodStart" < "periodEnd")
);
CREATE UNIQUE INDEX "AccountingPeriod_organizationId_periodStart_periodEnd_key" ON "AccountingPeriod"("organizationId", "periodStart", "periodEnd");
CREATE INDEX "AccountingPeriod_organizationId_periodStart_periodEnd_idx" ON "AccountingPeriod"("organizationId", "periodStart", "periodEnd");
ALTER TABLE "AccountingPeriod" ADD CONSTRAINT "AccountingPeriod_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AccountingPeriod" ADD CONSTRAINT "AccountingPeriod_closer_tenant_fkey" FOREIGN KEY ("closedByMemberId", "organizationId") REFERENCES "Member"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE FUNCTION proofpay_reject_overlapping_period() RETURNS trigger AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "AccountingPeriod" WHERE "organizationId" = NEW."organizationId" AND "periodStart" < NEW."periodEnd" AND "periodEnd" > NEW."periodStart") THEN
    RAISE EXCEPTION 'Accounting period overlaps an existing close';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "AccountingPeriod_no_overlap" BEFORE INSERT ON "AccountingPeriod" FOR EACH ROW EXECUTE FUNCTION proofpay_reject_overlapping_period();

CREATE FUNCTION proofpay_reject_accounting_period_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Accounting periods are immutable';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "AccountingPeriod_immutable" BEFORE UPDATE OR DELETE ON "AccountingPeriod" FOR EACH ROW EXECUTE FUNCTION proofpay_reject_accounting_period_mutation();

CREATE FUNCTION proofpay_reject_closed_journal_mutation() RETURNS trigger AS $$
DECLARE
  org_id TEXT;
  posted_at TIMESTAMP(3);
  old_org_id TEXT;
  old_posted_at TIMESTAMP(3);
BEGIN
  IF TG_TABLE_NAME = 'JournalEntry' THEN
    IF TG_OP <> 'DELETE' THEN org_id := NEW."organizationId"; posted_at := NEW."postedAt"; END IF;
    IF TG_OP <> 'INSERT' THEN old_org_id := OLD."organizationId"; old_posted_at := OLD."postedAt"; END IF;
  ELSE
    IF TG_OP <> 'DELETE' THEN SELECT "organizationId", "postedAt" INTO org_id, posted_at FROM "JournalEntry" WHERE id = NEW."journalEntryId"; END IF;
    IF TG_OP <> 'INSERT' THEN SELECT "organizationId", "postedAt" INTO old_org_id, old_posted_at FROM "JournalEntry" WHERE id = OLD."journalEntryId"; END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM "AccountingPeriod" WHERE "organizationId" = org_id AND posted_at >= "periodStart" AND posted_at < "periodEnd")
     OR EXISTS (SELECT 1 FROM "AccountingPeriod" WHERE "organizationId" = old_org_id AND old_posted_at >= "periodStart" AND old_posted_at < "periodEnd") THEN
    RAISE EXCEPTION 'Accounting period is closed';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "JournalEntry_closed_period" BEFORE INSERT OR UPDATE OR DELETE ON "JournalEntry" FOR EACH ROW EXECUTE FUNCTION proofpay_reject_closed_journal_mutation();
CREATE TRIGGER "JournalLine_closed_period" BEFORE INSERT OR UPDATE OR DELETE ON "JournalLine" FOR EACH ROW EXECUTE FUNCTION proofpay_reject_closed_journal_mutation();
