ALTER TABLE "Invoice" ADD COLUMN "onchainId" TEXT;
CREATE UNIQUE INDEX "Invoice_onchainId_key" ON "Invoice"("onchainId");
CREATE UNIQUE INDEX "VerificationJob_sourceChainKey_sourceTxHash_key"
ON "VerificationJob"("sourceChainKey", "sourceTxHash");
