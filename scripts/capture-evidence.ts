import { createPublicClient, http } from "viem";
import { pathToFileURL } from "node:url";
import { checked, hashPattern, required, writeJson } from "./release-lib.ts";

const allowedRejections = new Set(["UNDERPAID", "DUPLICATE_TRANSACTION"]);

export async function captureEvidence() {
  const names = ["SOURCE_RPC_URL", "CREDITCOIN_RPC_URL", "INVOICE_SOURCE_TX_HASH", "INVOICE_CREDITCOIN_TX_HASH", "PAYROLL_SOURCE_TX_HASH", "PAYROLL_CREDITCOIN_TX_HASH", "REJECTION_SOURCE_TX_HASH", "REJECTION_CREDITCOIN_TX_HASH", "REJECTION_CODE"];
  const env = required(names);
  if (!allowedRejections.has(env.REJECTION_CODE)) throw new Error("REJECTION_CODE must be UNDERPAID or DUPLICATE_TRANSACTION");
  const source = createPublicClient({ transport: http(env.SOURCE_RPC_URL) });
  const creditcoin = createPublicClient({ transport: http(env.CREDITCOIN_RPC_URL) });
  const receipt = async (client: typeof source, name: string) => client.getTransactionReceipt({ hash: checked(env[name], hashPattern, name) as `0x${string}` });
  const [invoiceSource, invoiceCreditcoin, payrollSource, payrollCreditcoin, rejectionSource, rejectionCreditcoin] = await Promise.all([
    receipt(source, "INVOICE_SOURCE_TX_HASH"), receipt(creditcoin as typeof source, "INVOICE_CREDITCOIN_TX_HASH"), receipt(source, "PAYROLL_SOURCE_TX_HASH"), receipt(creditcoin as typeof source, "PAYROLL_CREDITCOIN_TX_HASH"), receipt(source, "REJECTION_SOURCE_TX_HASH"), receipt(creditcoin as typeof source, "REJECTION_CREDITCOIN_TX_HASH"),
  ]);
  if ([invoiceSource, invoiceCreditcoin, payrollSource, payrollCreditcoin, rejectionSource].some((item) => item.status !== "success")) throw new Error("A required successful transaction reverted");
  if (rejectionCreditcoin.status !== "reverted") throw new Error("Rejection transaction did not revert");
  const evidence = {
    status: "complete",
    capturedAt: new Date().toISOString(),
    invoice: { status: "SETTLED", sourceTxHash: env.INVOICE_SOURCE_TX_HASH.toLowerCase(), creditcoinTxHash: env.INVOICE_CREDITCOIN_TX_HASH.toLowerCase() },
    payroll: { status: "SETTLED", sourceTxHash: env.PAYROLL_SOURCE_TX_HASH.toLowerCase(), creditcoinTxHash: env.PAYROLL_CREDITCOIN_TX_HASH.toLowerCase() },
    rejection: { status: "REJECTED", code: env.REJECTION_CODE, sourceTxHash: env.REJECTION_SOURCE_TX_HASH.toLowerCase(), creditcoinTxHash: env.REJECTION_CREDITCOIN_TX_HASH.toLowerCase() },
  };
  writeJson("evidence/live-testnet.json", evidence);
  return evidence;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(await captureEvidence()));
