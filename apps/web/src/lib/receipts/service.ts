import type { PrismaClient } from "@prisma/client";

export async function findPublicReceipt(db: PrismaClient, publicToken: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(publicToken)) return null;
  const receipt = await db.settlement.findUnique({
    where: { publicToken },
    select: {
      publicToken: true,
      obligationKind: true,
      token: true,
      amountAtomic: true,
      sourceChainKey: true,
      sourceTxHash: true,
      creditcoinTxHash: true,
      finalizedAt: true,
    },
  });
  return receipt && {
    publicToken: receipt.publicToken,
    obligationKind: receipt.obligationKind,
    token: receipt.token,
    status: "SETTLED" as const,
    amountAtomic: receipt.amountAtomic.toString(),
    sourceChainKey: receipt.sourceChainKey.toString(),
    sourceTxHash: receipt.sourceTxHash,
    creditcoinTxHash: receipt.creditcoinTxHash,
    finalizedAt: receipt.finalizedAt,
  };
}
