ALTER TABLE "Organization" ADD COLUMN "receiverAddress" TEXT;

UPDATE "Organization" AS organization
SET "receiverAddress" = member."walletAddress"
FROM "Member" AS member
WHERE member."organizationId" = organization."id"
  AND member."role" = 'OWNER';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Organization" WHERE "receiverAddress" IS NULL) THEN
    RAISE EXCEPTION 'Every existing organization must have an owner receiver before migration';
  END IF;
END $$;

ALTER TABLE "Organization"
ALTER COLUMN "receiverAddress" SET NOT NULL,
ADD CONSTRAINT "Organization_receiverAddress_evm_check"
CHECK ("receiverAddress" ~ '^0x[0-9A-Fa-f]{40}$');
