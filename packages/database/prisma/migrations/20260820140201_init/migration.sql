-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'OPEN', 'PROOF_PENDING', 'SETTLED', 'EXPIRED', 'VOID');

-- CreateEnum
CREATE TYPE "PayRunStatus" AS ENUM ('DRAFT', 'APPROVED', 'PROOF_PENDING', 'SETTLED', 'FAILED');

-- CreateEnum
CREATE TYPE "PayItemStatus" AS ENUM ('UNPAID', 'SETTLED');

-- CreateEnum
CREATE TYPE "VerificationJobStatus" AS ENUM ('QUEUED', 'WAITING_ATTESTATION', 'PROOF_READY', 'SUBMITTED_TO_CREDITCOIN', 'CONFIRMED', 'RETRYABLE_FAILED', 'TERMINAL_FAILED');

-- CreateEnum
CREATE TYPE "ObligationKind" AS ENUM ('INVOICE', 'PAY_RUN');

-- CreateEnum
CREATE TYPE "ReconciliationCode" AS ENUM ('OVERPAID', 'UNDERPAID', 'WRONG_TOKEN', 'WRONG_RECEIVER', 'WRONG_AMOUNT', 'INCOMPLETE_PAY_RUN');

-- CreateEnum
CREATE TYPE "LedgerAccountType" AS ENUM ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE');

-- CreateEnum
CREATE TYPE "JournalSide" AS ENUM ('DEBIT', 'CREDIT');

-- CreateTable
CREATE TABLE "Organization" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Counterparty" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Counterparty_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Wallet" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "counterpartyId" TEXT,
    "chainKey" BIGINT NOT NULL,
    "address" TEXT NOT NULL,
    "label" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Wallet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "counterpartyId" TEXT,
    "idempotencyKey" TEXT,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'DRAFT',
    "token" TEXT NOT NULL,
    "receiver" TEXT NOT NULL,
    "amountAtomic" BIGINT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "registrationTxHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayRun" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "idempotencyKey" TEXT,
    "status" "PayRunStatus" NOT NULL DEFAULT 'DRAFT',
    "token" TEXT NOT NULL,
    "totalAmountAtomic" BIGINT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "registrationTxHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayItem" (
    "id" TEXT NOT NULL,
    "payRunId" TEXT NOT NULL,
    "counterpartyId" TEXT,
    "receiver" TEXT NOT NULL,
    "amountAtomic" BIGINT NOT NULL,
    "status" "PayItemStatus" NOT NULL DEFAULT 'UNPAID',
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationJob" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "invoiceId" TEXT,
    "payRunId" TEXT,
    "status" "VerificationJobStatus" NOT NULL DEFAULT 'QUEUED',
    "sourceChainKey" BIGINT NOT NULL,
    "sourceTxHash" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 8,
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leasedBy" TEXT,
    "leaseExpiresAt" TIMESTAMP(3),
    "creditcoinTxHash" TEXT,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VerificationJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Settlement" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "obligationKind" "ObligationKind" NOT NULL,
    "obligationId" TEXT NOT NULL,
    "invoiceId" TEXT,
    "payRunId" TEXT,
    "replayKey" TEXT NOT NULL,
    "sourceChainKey" BIGINT NOT NULL,
    "sourceBlockHeight" BIGINT NOT NULL,
    "sourceTransactionIndex" BIGINT NOT NULL,
    "sourceTxHash" TEXT NOT NULL,
    "sourceLogIndex" INTEGER NOT NULL,
    "creditcoinTxHash" TEXT NOT NULL,
    "creditcoinLogIndex" INTEGER NOT NULL,
    "token" TEXT NOT NULL,
    "sender" TEXT NOT NULL,
    "receiver" TEXT NOT NULL,
    "amountAtomic" BIGINT NOT NULL,
    "excessAmountAtomic" BIGINT NOT NULL DEFAULT 0,
    "finalizedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Settlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReconciliationException" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "invoiceId" TEXT,
    "payRunId" TEXT,
    "settlementId" TEXT,
    "code" "ReconciliationCode" NOT NULL,
    "differenceAtomic" BIGINT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "ReconciliationException_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LedgerAccount" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "LedgerAccountType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LedgerAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalEntry" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "settlementId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "postedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JournalEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalLine" (
    "id" TEXT NOT NULL,
    "journalEntryId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "side" "JournalSide" NOT NULL,
    "amountAtomic" BIGINT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JournalLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contentHash" TEXT,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Counterparty_organizationId_idx" ON "Counterparty"("organizationId");

-- CreateIndex
CREATE INDEX "Wallet_counterpartyId_idx" ON "Wallet"("counterpartyId");

-- CreateIndex
CREATE UNIQUE INDEX "Wallet_organizationId_chainKey_address_key" ON "Wallet"("organizationId", "chainKey", "address");

-- CreateIndex
CREATE INDEX "Invoice_counterpartyId_idx" ON "Invoice"("counterpartyId");

-- CreateIndex
CREATE INDEX "Invoice_organizationId_status_idx" ON "Invoice"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_organizationId_idempotencyKey_key" ON "Invoice"("organizationId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "PayRun_organizationId_status_idx" ON "PayRun"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PayRun_organizationId_idempotencyKey_key" ON "PayRun"("organizationId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "PayItem_counterpartyId_idx" ON "PayItem"("counterpartyId");

-- CreateIndex
CREATE UNIQUE INDEX "PayItem_payRunId_position_key" ON "PayItem"("payRunId", "position");

-- CreateIndex
CREATE INDEX "VerificationJob_status_availableAt_leaseExpiresAt_idx" ON "VerificationJob"("status", "availableAt", "leaseExpiresAt");

-- CreateIndex
CREATE INDEX "VerificationJob_invoiceId_idx" ON "VerificationJob"("invoiceId");

-- CreateIndex
CREATE INDEX "VerificationJob_payRunId_idx" ON "VerificationJob"("payRunId");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationJob_organizationId_idempotencyKey_key" ON "VerificationJob"("organizationId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "Settlement_invoiceId_key" ON "Settlement"("invoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "Settlement_payRunId_key" ON "Settlement"("payRunId");

-- CreateIndex
CREATE UNIQUE INDEX "Settlement_replayKey_key" ON "Settlement"("replayKey");

-- CreateIndex
CREATE INDEX "Settlement_organizationId_finalizedAt_idx" ON "Settlement"("organizationId", "finalizedAt");

-- CreateIndex
CREATE INDEX "Settlement_obligationKind_obligationId_idx" ON "Settlement"("obligationKind", "obligationId");

-- CreateIndex
CREATE UNIQUE INDEX "Settlement_sourceChainKey_sourceTxHash_sourceLogIndex_key" ON "Settlement"("sourceChainKey", "sourceTxHash", "sourceLogIndex");

-- CreateIndex
CREATE UNIQUE INDEX "Settlement_creditcoinTxHash_creditcoinLogIndex_key" ON "Settlement"("creditcoinTxHash", "creditcoinLogIndex");

-- CreateIndex
CREATE UNIQUE INDEX "ReconciliationException_settlementId_key" ON "ReconciliationException"("settlementId");

-- CreateIndex
CREATE INDEX "ReconciliationException_organizationId_code_resolvedAt_idx" ON "ReconciliationException"("organizationId", "code", "resolvedAt");

-- CreateIndex
CREATE INDEX "ReconciliationException_invoiceId_idx" ON "ReconciliationException"("invoiceId");

-- CreateIndex
CREATE INDEX "ReconciliationException_payRunId_idx" ON "ReconciliationException"("payRunId");

-- CreateIndex
CREATE UNIQUE INDEX "LedgerAccount_organizationId_code_key" ON "LedgerAccount"("organizationId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "JournalEntry_settlementId_key" ON "JournalEntry"("settlementId");

-- CreateIndex
CREATE INDEX "JournalEntry_organizationId_postedAt_idx" ON "JournalEntry"("organizationId", "postedAt");

-- CreateIndex
CREATE INDEX "JournalLine_journalEntryId_idx" ON "JournalLine"("journalEntryId");

-- CreateIndex
CREATE INDEX "JournalLine_accountId_idx" ON "JournalLine"("accountId");

-- CreateIndex
CREATE INDEX "Report_organizationId_periodStart_periodEnd_idx" ON "Report"("organizationId", "periodStart", "periodEnd");

-- AddForeignKey
ALTER TABLE "Counterparty" ADD CONSTRAINT "Counterparty_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_counterpartyId_fkey" FOREIGN KEY ("counterpartyId") REFERENCES "Counterparty"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_counterpartyId_fkey" FOREIGN KEY ("counterpartyId") REFERENCES "Counterparty"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayRun" ADD CONSTRAINT "PayRun_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayItem" ADD CONSTRAINT "PayItem_payRunId_fkey" FOREIGN KEY ("payRunId") REFERENCES "PayRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayItem" ADD CONSTRAINT "PayItem_counterpartyId_fkey" FOREIGN KEY ("counterpartyId") REFERENCES "Counterparty"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationJob" ADD CONSTRAINT "VerificationJob_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationJob" ADD CONSTRAINT "VerificationJob_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationJob" ADD CONSTRAINT "VerificationJob_payRunId_fkey" FOREIGN KEY ("payRunId") REFERENCES "PayRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_payRunId_fkey" FOREIGN KEY ("payRunId") REFERENCES "PayRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReconciliationException" ADD CONSTRAINT "ReconciliationException_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReconciliationException" ADD CONSTRAINT "ReconciliationException_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReconciliationException" ADD CONSTRAINT "ReconciliationException_payRunId_fkey" FOREIGN KEY ("payRunId") REFERENCES "PayRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReconciliationException" ADD CONSTRAINT "ReconciliationException_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "Settlement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerAccount" ADD CONSTRAINT "LedgerAccount_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "Settlement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "JournalEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "LedgerAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Operational invariants that Prisma cannot express.
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_positive_amount" CHECK ("amountAtomic" > 0);
ALTER TABLE "PayRun" ADD CONSTRAINT "PayRun_positive_amount" CHECK ("totalAmountAtomic" > 0);
ALTER TABLE "PayItem" ADD CONSTRAINT "PayItem_positive_amount" CHECK ("amountAtomic" > 0);
ALTER TABLE "PayItem" ADD CONSTRAINT "PayItem_nonnegative_position" CHECK (position >= 0);
ALTER TABLE "VerificationJob" ADD CONSTRAINT "VerificationJob_one_obligation" CHECK (num_nonnulls("invoiceId", "payRunId") = 1);
ALTER TABLE "VerificationJob" ADD CONSTRAINT "VerificationJob_bounded_attempts" CHECK (attempts >= 0 AND "maxAttempts" > 0 AND attempts <= "maxAttempts");
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_one_obligation" CHECK (
  ("obligationKind" = 'INVOICE' AND "invoiceId" IS NOT NULL AND "payRunId" IS NULL AND "obligationId" = "invoiceId") OR
  ("obligationKind" = 'PAY_RUN' AND "payRunId" IS NOT NULL AND "invoiceId" IS NULL AND "obligationId" = "payRunId")
);
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_positive_amount" CHECK ("amountAtomic" > 0);
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_nonnegative_excess" CHECK ("excessAmountAtomic" >= 0);
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_nonnegative_log_indexes" CHECK ("sourceLogIndex" >= 0 AND "creditcoinLogIndex" >= 0);
ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_positive_amount" CHECK ("amountAtomic" > 0);
ALTER TABLE "Report" ADD CONSTRAINT "Report_valid_period" CHECK ("periodEnd" >= "periodStart");

CREATE FUNCTION proofpay_reject_settlement_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Settlements are immutable';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Settlement_immutable"
BEFORE UPDATE OR DELETE ON "Settlement"
FOR EACH ROW EXECUTE FUNCTION proofpay_reject_settlement_mutation();

CREATE FUNCTION proofpay_require_primary_journal() RETURNS trigger AS $$
DECLARE
  target_settlement_id TEXT;
BEGIN
  IF TG_TABLE_NAME = 'Settlement' THEN
    target_settlement_id := NEW.id;
  ELSE
    target_settlement_id := COALESCE(NEW."settlementId", OLD."settlementId");
  END IF;

  IF EXISTS (SELECT 1 FROM "Settlement" WHERE id = target_settlement_id) AND
     (SELECT count(*) FROM "JournalEntry" WHERE "settlementId" = target_settlement_id) <> 1 THEN
    RAISE EXCEPTION 'Settlement requires exactly one primary journal';
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER "Settlement_requires_primary_journal"
AFTER INSERT ON "Settlement"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION proofpay_require_primary_journal();

CREATE CONSTRAINT TRIGGER "JournalEntry_preserves_primary_journal"
AFTER INSERT OR UPDATE OR DELETE ON "JournalEntry"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION proofpay_require_primary_journal();

CREATE FUNCTION proofpay_require_balanced_journal() RETURNS trigger AS $$
DECLARE
  target_journal_id TEXT := COALESCE(NEW."journalEntryId", OLD."journalEntryId");
  line_count BIGINT;
  debit_total NUMERIC;
  credit_total NUMERIC;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "JournalEntry" WHERE id = target_journal_id) THEN
    RETURN NULL;
  END IF;

  SELECT count(*),
         COALESCE(sum("amountAtomic") FILTER (WHERE side = 'DEBIT'), 0),
         COALESCE(sum("amountAtomic") FILTER (WHERE side = 'CREDIT'), 0)
  INTO line_count, debit_total, credit_total
  FROM "JournalLine"
  WHERE "journalEntryId" = target_journal_id;

  IF line_count < 2 OR debit_total <> credit_total THEN
    RAISE EXCEPTION 'Journal must contain at least two balanced lines';
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER "JournalLine_balanced_journal"
AFTER INSERT OR UPDATE OR DELETE ON "JournalLine"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION proofpay_require_balanced_journal();
