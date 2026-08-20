ALTER TABLE "Member" ADD COLUMN "walletAddressKey" TEXT;

UPDATE "Member" SET "walletAddressKey" = lower("walletAddress");

ALTER TABLE "Member"
ALTER COLUMN "walletAddressKey" SET NOT NULL,
ADD CONSTRAINT "Member_walletAddressKey_lower_check" CHECK ("walletAddressKey" = lower("walletAddress"));

CREATE UNIQUE INDEX "Member_walletAddressKey_key" ON "Member"("walletAddressKey");
