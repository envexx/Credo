ALTER TABLE "Settlement" ADD COLUMN "publicToken" TEXT;
UPDATE "Settlement" SET "publicToken" = gen_random_uuid()::text;
ALTER TABLE "Settlement" ALTER COLUMN "publicToken" SET NOT NULL;
ALTER TABLE "Settlement" ALTER COLUMN "publicToken" SET DEFAULT gen_random_uuid()::text;
CREATE UNIQUE INDEX "Settlement_publicToken_key" ON "Settlement"("publicToken");
