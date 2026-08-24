import type { PrismaClient } from "@prisma/client";
import { financingEligibility, type FinancingEligibility } from "@credo/domain";

export type PublicEvidence = {
  schemaVersion: "1.0";
  publicToken: string;
  obligationKind: string;
  status: "SETTLED";
  token: string;
  amountAtomic: string;
  sourceChainKey: string;
  sourceTxHash: string;
  creditcoinTxHash: string;
  finalizedAt: Date;
  verification: {
    mechanism: "attestcoin-usc-v2";
    nativeVerifier: string;
  };
  ledger: {
    posted: boolean;
    balanced: boolean;
    debitTotalAtomic: string;
    creditTotalAtomic: string;
    lines: Array<{ accountType: string; side: string; amountAtomic: string }>;
  };
  links: {
    sourceExplorer: string;
    creditcoinExplorer: string;
    receiptPage: string;
  };
  eligibility: FinancingEligibility;
};

const PUBLIC_TOKEN_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Native USC v2 verifier precompile on Creditcoin (public protocol constant).
const CREDITCOIN_NATIVE_VERIFIER = "0x0FD2";

export async function findPublicEvidence(
  db: PrismaClient,
  publicToken: string,
  siteUrl = "https://credo.coresolution.digital",
): Promise<PublicEvidence | null> {
  if (!PUBLIC_TOKEN_PATTERN.test(publicToken)) return null;
  const row = await db.settlement.findUnique({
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
      journalEntry: {
        select: {
          lines: {
            select: {
              side: true,
              amountAtomic: true,
              account: { select: { type: true } },
            },
          },
        },
      },
    },
  });
  if (!row) return null;

  const lines = row.journalEntry?.lines ?? [];
  const debitTotal = lines
    .filter((l) => l.side === "DEBIT")
    .reduce((sum, l) => sum + l.amountAtomic, 0n);
  const creditTotal = lines
    .filter((l) => l.side === "CREDIT")
    .reduce((sum, l) => sum + l.amountAtomic, 0n);
  const balanced = lines.length > 0 && debitTotal === creditTotal;

  const evidence: Omit<PublicEvidence, "eligibility"> = {
    schemaVersion: "1.0",
    publicToken: row.publicToken,
    obligationKind: row.obligationKind,
    status: "SETTLED",
    token: row.token,
    amountAtomic: row.amountAtomic.toString(),
    sourceChainKey: row.sourceChainKey.toString(),
    sourceTxHash: row.sourceTxHash,
    creditcoinTxHash: row.creditcoinTxHash,
    finalizedAt: row.finalizedAt,
    verification: {
      mechanism: "attestcoin-usc-v2",
      nativeVerifier: CREDITCOIN_NATIVE_VERIFIER,
    },
    ledger: {
      posted: lines.length > 0,
      balanced,
      debitTotalAtomic: debitTotal.toString(),
      creditTotalAtomic: creditTotal.toString(),
      lines: lines.map((l) => ({
        accountType: l.account.type,
        side: l.side,
        amountAtomic: l.amountAtomic.toString(),
      })),
    },
    links: {
      sourceExplorer: `https://sepolia.etherscan.io/tx/${row.sourceTxHash}`,
      creditcoinExplorer: `https://creditcoin-testnet.blockscout.com/tx/${row.creditcoinTxHash}`,
      receiptPage: `${siteUrl}/receipts/${row.publicToken}`,
    },
  };
  return { ...evidence, eligibility: financingEligibility(evidence) };
}
