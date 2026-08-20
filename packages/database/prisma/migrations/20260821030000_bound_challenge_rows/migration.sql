ALTER TABLE "AuthChallenge"
DROP CONSTRAINT "AuthChallenge_nextReceiver_check";

ALTER TABLE "AuthChallenge"
ADD CONSTRAINT "AuthChallenge_nextReceiver_check"
CHECK (
  ("purpose" = 'SIGN_IN' AND "nextReceiver" IS NULL)
  OR
  ("purpose" = 'CHANGE_RECEIVER_WALLET'
    AND "nextReceiver" IS NOT NULL
    AND "nextReceiver" ~ '^0x[0-9a-f]{40}$'
    AND "nextReceiver" = lower("nextReceiver"))
);

WITH ranked AS (
  SELECT "id", row_number() OVER (
    PARTITION BY "address", "purpose"
    ORDER BY "issuedAt" DESC, "id" DESC
  ) AS position
  FROM "AuthChallenge"
)
DELETE FROM "AuthChallenge"
USING ranked
WHERE "AuthChallenge"."id" = ranked."id"
  AND ranked.position > 1;

CREATE UNIQUE INDEX "AuthChallenge_address_purpose_key"
ON "AuthChallenge"("address", "purpose");
