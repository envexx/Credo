CREATE UNIQUE INDEX "Settlement_sourceChainKey_sourceBlockHeight_sourceTransactionIndex_key"
ON "Settlement"("sourceChainKey", "sourceBlockHeight", "sourceTransactionIndex");
