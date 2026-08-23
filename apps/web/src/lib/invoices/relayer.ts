import type { Invoice } from "@prisma/client";
import { createPublicClient, createWalletClient, defineChain, http, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import type { InvoiceRelayer } from "./service";
import type { PayRunRelayer } from "../payroll/service";

const abi = [{
  type: "function",
  name: "registerInvoice",
  stateMutability: "nonpayable",
  inputs: [
    { name: "invoiceId", type: "bytes32" },
    { name: "token", type: "address" },
    { name: "receiver", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "expiresAt", type: "uint64" },
  ],
  outputs: [],
}, {
  type: "function", name: "registerPayRun", stateMutability: "nonpayable",
  inputs: [{ name: "payRunId", type: "bytes32" }, { name: "token", type: "address" }, { name: "recipients", type: "address[]" }, { name: "amounts", type: "uint256[]" }, { name: "expiresAt", type: "uint64" }], outputs: [],
}] as const;

const PK_PATTERN = /^0x[0-9a-fA-F]{64}$/;

/** Accepts keys stored with or without the 0x prefix; rejects malformed values with a clear error. */
function normalizePrivateKey(value: string | undefined): Hex | undefined {
  if (!value) return undefined;
  const raw = value.trim();
  const key = (raw.startsWith("0x") ? raw : `0x${raw}`) as Hex;
  if (!PK_PATTERN.test(key)) throw new Error("Invalid relayer private key format");
  return key;
}

export function creditcoinRelayerFromEnv(): InvoiceRelayer & PayRunRelayer {
  const rpcUrl = process.env.CREDITCOIN_RPC_URL;
  const contract = process.env.CREDO_SETTLEMENT_ADDRESS as Address | undefined;
  const privateKey = normalizePrivateKey(process.env.SOURCE_DEPLOYER_PRIVATE_KEY ?? process.env.CREDITCOIN_RELAYER_PRIVATE_KEY);
  const chainId = Number(process.env.CHAIN_ID);
  if (!rpcUrl || !contract || !privateKey || !Number.isSafeInteger(chainId) || chainId <= 0) {
    throw new Error("Creditcoin relayer is not configured");
  }
  const chain = defineChain({ id: chainId, name: "Creditcoin", nativeCurrency: { name: "CTC", symbol: "CTC", decimals: 18 }, rpcUrls: { default: { http: [rpcUrl] } } });
  const transport = http(rpcUrl);
  const account = privateKeyToAccount(privateKey);
  const wallet = createWalletClient({ account, chain, transport });
  const publicClient = createPublicClient({ chain, transport });

  return {
    registerInvoice: (invoice: Invoice) => wallet.writeContract({
      abi,
      address: contract,
      functionName: "registerInvoice",
      args: [invoice.onchainId as Hex, invoice.token as Address, invoice.receiver as Address, invoice.amountAtomic, BigInt(Math.floor(invoice.expiresAt.getTime() / 1000))],
    }),
    registerPayRun: (payRun) => wallet.writeContract({
      abi, address: contract, functionName: "registerPayRun",
      args: [payRun.onchainId as Hex, payRun.token as Address, payRun.items.map((item) => item.receiver as Address), payRun.items.map((item) => item.amountAtomic), BigInt(Math.floor(payRun.expiresAt.getTime() / 1000))],
    }),
    async waitForReceipt(txHash) {
      return (await publicClient.waitForTransactionReceipt({ hash: txHash })).status;
    },
  };
}
