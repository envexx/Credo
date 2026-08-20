ALTER TYPE "ReconciliationCode" ADD VALUE 'NO_MATCH';
ALTER TYPE "ReconciliationCode" ADD VALUE 'DUPLICATE_TRANSACTION';
ALTER TYPE "ReconciliationCode" ADD VALUE 'EXPIRED_OBLIGATION';
ALTER TYPE "ReconciliationCode" ADD VALUE 'FAILED_SOURCE_TRANSACTION';

ALTER INDEX "Settlement_sourceChainKey_sourceBlockHeight_sourceTransactionIndex_key"
RENAME TO "Settlement_replay_identity_key";

ALTER TABLE "PayItem" ADD COLUMN "organizationId" TEXT;
UPDATE "PayItem" item
SET "organizationId" = run."organizationId"
FROM "PayRun" run
WHERE run.id = item."payRunId";
ALTER TABLE "PayItem" ALTER COLUMN "organizationId" SET NOT NULL;

ALTER TABLE "JournalLine" ADD COLUMN "organizationId" TEXT;
UPDATE "JournalLine" line
SET "organizationId" = entry."organizationId"
FROM "JournalEntry" entry
WHERE entry.id = line."journalEntryId";
ALTER TABLE "JournalLine" ALTER COLUMN "organizationId" SET NOT NULL;

ALTER TABLE "Wallet" DROP CONSTRAINT "Wallet_counterpartyId_fkey";
ALTER TABLE "Invoice" DROP CONSTRAINT "Invoice_counterpartyId_fkey";
ALTER TABLE "PayItem" DROP CONSTRAINT "PayItem_payRunId_fkey";
ALTER TABLE "PayItem" DROP CONSTRAINT "PayItem_counterpartyId_fkey";
ALTER TABLE "VerificationJob" DROP CONSTRAINT "VerificationJob_invoiceId_fkey";
ALTER TABLE "VerificationJob" DROP CONSTRAINT "VerificationJob_payRunId_fkey";
ALTER TABLE "Settlement" DROP CONSTRAINT "Settlement_invoiceId_fkey";
ALTER TABLE "Settlement" DROP CONSTRAINT "Settlement_payRunId_fkey";
ALTER TABLE "ReconciliationException" DROP CONSTRAINT "ReconciliationException_invoiceId_fkey";
ALTER TABLE "ReconciliationException" DROP CONSTRAINT "ReconciliationException_payRunId_fkey";
ALTER TABLE "ReconciliationException" DROP CONSTRAINT "ReconciliationException_settlementId_fkey";
ALTER TABLE "JournalEntry" DROP CONSTRAINT "JournalEntry_settlementId_fkey";
ALTER TABLE "JournalLine" DROP CONSTRAINT "JournalLine_journalEntryId_fkey";
ALTER TABLE "JournalLine" DROP CONSTRAINT "JournalLine_accountId_fkey";

CREATE UNIQUE INDEX "Counterparty_tenant_key" ON "Counterparty"(id, "organizationId");
CREATE UNIQUE INDEX "Invoice_tenant_key" ON "Invoice"(id, "organizationId");
CREATE UNIQUE INDEX "PayRun_tenant_key" ON "PayRun"(id, "organizationId");
CREATE UNIQUE INDEX "Settlement_tenant_key" ON "Settlement"(id, "organizationId");
CREATE UNIQUE INDEX "Settlement_invoice_tenant_key" ON "Settlement"("invoiceId", "organizationId");
CREATE UNIQUE INDEX "Settlement_payrun_tenant_key" ON "Settlement"("payRunId", "organizationId");
CREATE UNIQUE INDEX "Exception_settlement_tenant_key" ON "ReconciliationException"("settlementId", "organizationId");
CREATE UNIQUE INDEX "LedgerAccount_tenant_key" ON "LedgerAccount"(id, "organizationId");
CREATE UNIQUE INDEX "JournalEntry_tenant_key" ON "JournalEntry"(id, "organizationId");
CREATE UNIQUE INDEX "JournalEntry_settlement_tenant_key" ON "JournalEntry"("settlementId", "organizationId");

ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_counterparty_tenant_fkey"
FOREIGN KEY ("counterpartyId", "organizationId") REFERENCES "Counterparty"(id, "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_counterparty_tenant_fkey"
FOREIGN KEY ("counterpartyId", "organizationId") REFERENCES "Counterparty"(id, "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PayItem" ADD CONSTRAINT "PayItem_payrun_tenant_fkey"
FOREIGN KEY ("payRunId", "organizationId") REFERENCES "PayRun"(id, "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayItem" ADD CONSTRAINT "PayItem_counterparty_tenant_fkey"
FOREIGN KEY ("counterpartyId", "organizationId") REFERENCES "Counterparty"(id, "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VerificationJob" ADD CONSTRAINT "VerificationJob_invoice_tenant_fkey"
FOREIGN KEY ("invoiceId", "organizationId") REFERENCES "Invoice"(id, "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VerificationJob" ADD CONSTRAINT "VerificationJob_payrun_tenant_fkey"
FOREIGN KEY ("payRunId", "organizationId") REFERENCES "PayRun"(id, "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_invoice_tenant_fkey"
FOREIGN KEY ("invoiceId", "organizationId") REFERENCES "Invoice"(id, "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_payrun_tenant_fkey"
FOREIGN KEY ("payRunId", "organizationId") REFERENCES "PayRun"(id, "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ReconciliationException" ADD CONSTRAINT "Exception_invoice_tenant_fkey"
FOREIGN KEY ("invoiceId", "organizationId") REFERENCES "Invoice"(id, "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReconciliationException" ADD CONSTRAINT "Exception_payrun_tenant_fkey"
FOREIGN KEY ("payRunId", "organizationId") REFERENCES "PayRun"(id, "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReconciliationException" ADD CONSTRAINT "Exception_settlement_tenant_fkey"
FOREIGN KEY ("settlementId", "organizationId") REFERENCES "Settlement"(id, "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_settlement_tenant_fkey"
FOREIGN KEY ("settlementId", "organizationId") REFERENCES "Settlement"(id, "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_entry_tenant_fkey"
FOREIGN KEY ("journalEntryId", "organizationId") REFERENCES "JournalEntry"(id, "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_account_tenant_fkey"
FOREIGN KEY ("accountId", "organizationId") REFERENCES "LedgerAccount"(id, "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION proofpay_require_primary_journal() RETURNS trigger AS $$
DECLARE
  target_ids TEXT[];
  target_id TEXT;
  checked_id TEXT;
BEGIN
  IF TG_TABLE_NAME = 'Settlement' THEN
    target_ids := ARRAY[NEW.id];
  ELSIF TG_OP = 'INSERT' THEN
    target_ids := ARRAY[NEW."settlementId"];
  ELSIF TG_OP = 'DELETE' THEN
    target_ids := ARRAY[OLD."settlementId"];
  ELSE
    target_ids := ARRAY[OLD."settlementId", NEW."settlementId"];
  END IF;

  FOREACH target_id IN ARRAY target_ids LOOP
    IF target_id IS NULL OR target_id IS NOT DISTINCT FROM checked_id THEN
      CONTINUE;
    END IF;
    checked_id := target_id;
    IF EXISTS (SELECT 1 FROM "Settlement" WHERE id = target_id) AND
       (SELECT count(*) FROM "JournalEntry" WHERE "settlementId" = target_id) <> 1 THEN
      RAISE EXCEPTION 'Settlement requires exactly one primary journal';
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION proofpay_require_balanced_journal() RETURNS trigger AS $$
DECLARE
  target_ids TEXT[];
  target_id TEXT;
  checked_id TEXT;
  line_count BIGINT;
  debit_total NUMERIC;
  credit_total NUMERIC;
BEGIN
  IF TG_TABLE_NAME = 'JournalEntry' THEN
    target_ids := ARRAY[NEW.id];
  ELSIF TG_OP = 'INSERT' THEN
    target_ids := ARRAY[NEW."journalEntryId"];
  ELSIF TG_OP = 'DELETE' THEN
    target_ids := ARRAY[OLD."journalEntryId"];
  ELSE
    target_ids := ARRAY[OLD."journalEntryId", NEW."journalEntryId"];
  END IF;

  FOREACH target_id IN ARRAY target_ids LOOP
    IF target_id IS NULL OR target_id IS NOT DISTINCT FROM checked_id THEN
      CONTINUE;
    END IF;
    checked_id := target_id;
    IF NOT EXISTS (SELECT 1 FROM "JournalEntry" WHERE id = target_id) THEN
      CONTINUE;
    END IF;

    SELECT count(*),
           COALESCE(sum("amountAtomic") FILTER (WHERE side = 'DEBIT'), 0),
           COALESCE(sum("amountAtomic") FILTER (WHERE side = 'CREDIT'), 0)
    INTO line_count, debit_total, credit_total
    FROM "JournalLine"
    WHERE "journalEntryId" = target_id;

    IF line_count < 2 OR debit_total <> credit_total THEN
      RAISE EXCEPTION 'Journal must contain at least two balanced lines';
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER "JournalEntry_requires_balanced_lines"
AFTER INSERT ON "JournalEntry"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION proofpay_require_balanced_journal();
