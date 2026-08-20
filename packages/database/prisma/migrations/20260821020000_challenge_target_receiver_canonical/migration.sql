ALTER TABLE "AuthChallenge" ADD COLUMN "nextReceiver" TEXT;

UPDATE "Organization" SET "receiverAddress" = lower("receiverAddress");

ALTER TABLE "Organization"
ADD CONSTRAINT "Organization_receiverAddress_lower_check"
CHECK ("receiverAddress" = lower("receiverAddress"));

ALTER TABLE "AuthChallenge"
ADD CONSTRAINT "AuthChallenge_nextReceiver_check"
CHECK (
  ("purpose" = 'SIGN_IN' AND "nextReceiver" IS NULL)
  OR
  ("purpose" = 'CHANGE_RECEIVER_WALLET'
    AND "nextReceiver" ~ '^0x[0-9a-f]{40}$'
    AND "nextReceiver" = lower("nextReceiver"))
);
