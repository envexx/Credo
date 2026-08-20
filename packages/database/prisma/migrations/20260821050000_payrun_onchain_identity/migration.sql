ALTER TABLE "PayRun" ADD COLUMN "onchainId" TEXT;
ALTER TABLE "PayRun" ADD COLUMN "commitment" TEXT;
CREATE UNIQUE INDEX "PayRun_onchainId_key" ON "PayRun"("onchainId");
