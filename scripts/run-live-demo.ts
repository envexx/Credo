import { createPublicClient, createWalletClient, defineChain, http, keccak256, parseAbi, toHex, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { AttestcoinClient, ProofNotReadyError } from "../packages/attestcoin/dist/client.js";
import type { ProofBundle } from "../packages/attestcoin/src/types.ts";
import { captureEvidence } from "./capture-evidence.ts";
import { addressPattern, checked, readJson, required } from "./release-lib.ts";

const env = required(["SOURCE_RPC_URL", "SOURCE_DEPLOYER_PRIVATE_KEY", "SOURCE_USDC_ADDRESS", "CREDITCOIN_RPC_URL", "PROOF_API_BASE_URL", "SOURCE_CHAIN_KEY"]);
const deployments = readJson("deployments/testnet.json");
const sourceKey = privateKey(env.SOURCE_DEPLOYER_PRIVATE_KEY);
const creditcoinKey = privateKey(process.env.CREDITCOIN_RELAYER_PRIVATE_KEY || env.SOURCE_DEPLOYER_PRIVATE_KEY);
const token = checked(env.SOURCE_USDC_ADDRESS, addressPattern, "SOURCE_USDC_ADDRESS") as Address;
const batchPay = checked(process.env.BATCH_PAY_ADDRESS || deployments.source.address, addressPattern, "BATCH_PAY_ADDRESS") as Address;
const settlement = checked(process.env.PROOFPAY_SETTLEMENT_ADDRESS || deployments.creditcoin.address, addressPattern, "PROOFPAY_SETTLEMENT_ADDRESS") as Address;
const sourceChainKey = BigInt(env.SOURCE_CHAIN_KEY);
const sourceChain = defineChain({ id: 11155111, name: "Sepolia", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [env.SOURCE_RPC_URL] } } });
const creditcoinChain = defineChain({ id: 102031, name: "Creditcoin CC3 Testnet", nativeCurrency: { name: "tCTC", symbol: "tCTC", decimals: 18 }, rpcUrls: { default: { http: [env.CREDITCOIN_RPC_URL] } } });
const sourceAccount = privateKeyToAccount(sourceKey);
const sourceWallet = createWalletClient({ account: sourceAccount, chain: sourceChain, transport: http(env.SOURCE_RPC_URL) });
const sourcePublic = createPublicClient({ chain: sourceChain, transport: http(env.SOURCE_RPC_URL) });
const creditcoinWallet = createWalletClient({ account: privateKeyToAccount(creditcoinKey), chain: creditcoinChain, transport: http(env.CREDITCOIN_RPC_URL) });
const creditcoinPublic = createPublicClient({ chain: creditcoinChain, transport: http(env.CREDITCOIN_RPC_URL) });
const attestcoin = new AttestcoinClient(env.PROOF_API_BASE_URL);
const erc20Abi = parseAbi(["function balanceOf(address) view returns (uint256)", "function transfer(address,uint256) returns (bool)", "function approve(address,uint256) returns (bool)"]);
const batchAbi = parseAbi(["function pay(bytes32,address,address[],uint256[])"]);
const proofInput = { type: "tuple", components: [{ name: "chainKey", type: "uint64" }, { name: "height", type: "uint64" }, { name: "encodedTransaction", type: "bytes" }, { name: "merkleProof", type: "tuple", components: [{ name: "root", type: "bytes32" }, { name: "siblings", type: "tuple[]", components: [{ name: "hash", type: "bytes32" }, { name: "isLeft", type: "bool" }] }] }, { name: "continuityProof", type: "tuple", components: [{ name: "lowerEndpointDigest", type: "bytes32" }, { name: "roots", type: "bytes32[]" }] }] } as const;
const settlementAbi = [{ type: "function", name: "registerInvoice", stateMutability: "nonpayable", inputs: [{ name: "invoiceId", type: "bytes32" }, { name: "token", type: "address" }, { name: "receiver", type: "address" }, { name: "amount", type: "uint256" }, { name: "expiresAt", type: "uint64" }], outputs: [] }, { type: "function", name: "registerPayRun", stateMutability: "nonpayable", inputs: [{ name: "payRunId", type: "bytes32" }, { name: "token", type: "address" }, { name: "recipients", type: "address[]" }, { name: "amounts", type: "uint256[]" }, { name: "expiresAt", type: "uint64" }], outputs: [] }, { type: "function", name: "settleInvoice", stateMutability: "nonpayable", inputs: [{ name: "invoiceId", type: "bytes32" }, proofInput], outputs: [] }, { type: "function", name: "settlePayRun", stateMutability: "nonpayable", inputs: [{ name: "payRunId", type: "bytes32" }, proofInput], outputs: [] }] as const;

const balance = await sourcePublic.readContract({ abi: erc20Abi, address: token, functionName: "balanceOf", args: [sourceAccount.address] });
if (balance < 9_000_000n) throw new Error(`Need 9 test USDC; wallet has ${Number(balance) / 1e6}`);
const expiresAt = BigInt(Math.floor(Date.now() / 1000) + 86_400);
const suffix = Date.now().toString();
const invoiceId = keccak256(toHex(`proofpay-invoice-${suffix}`));
const payRunId = keccak256(toHex(`proofpay-payroll-${suffix}`));
const rejectionId = keccak256(toHex(`proofpay-underpaid-${suffix}`));
const recipients = ["0x000000000000000000000000000000000000beef", "0x000000000000000000000000000000000000cafe"] as const;

await confirmedCreditcoin("register invoice", "registerInvoice", [invoiceId, token, sourceAccount.address, 5_000_000n, expiresAt]);
const invoiceSource = await confirmedSource("invoice payment", erc20Abi, token, "transfer", [sourceAccount.address, 5_000_000n]);
const invoiceProof = await waitForProof(invoiceSource);
const invoiceCreditcoin = await confirmedCreditcoin("settle invoice", "settleInvoice", [invoiceId, proofArgument(invoiceProof)]);

await confirmedCreditcoin("register payroll", "registerPayRun", [payRunId, token, recipients, [1_000_000n, 2_000_000n], expiresAt]);
await confirmedSource("approve payroll", erc20Abi, token, "approve", [batchPay, 3_000_000n]);
const payrollSource = await confirmedSource("execute payroll", batchAbi, batchPay, "pay", [payRunId, token, recipients, [1_000_000n, 2_000_000n]]);
const payrollProof = await waitForProof(payrollSource);
const payrollCreditcoin = await confirmedCreditcoin("settle payroll", "settlePayRun", [payRunId, proofArgument(payrollProof)]);

await confirmedCreditcoin("register underpayment", "registerInvoice", [rejectionId, token, sourceAccount.address, 2_000_000n, expiresAt]);
const rejectionSource = await confirmedSource("underpayment", erc20Abi, token, "transfer", [sourceAccount.address, 1_000_000n]);
const rejectionProof = await waitForProof(rejectionSource);
const rejectionCreditcoin = await creditcoinWallet.writeContract({ abi: settlementAbi, address: settlement, functionName: "settleInvoice", args: [rejectionId, proofArgument(rejectionProof)], gas: 10_000_000n });
const rejected = await creditcoinPublic.waitForTransactionReceipt({ hash: rejectionCreditcoin });
if (rejected.status !== "reverted") throw new Error("Expected underpayment settlement to revert");

Object.assign(process.env, { INVOICE_SOURCE_TX_HASH: invoiceSource, INVOICE_CREDITCOIN_TX_HASH: invoiceCreditcoin, PAYROLL_SOURCE_TX_HASH: payrollSource, PAYROLL_CREDITCOIN_TX_HASH: payrollCreditcoin, REJECTION_SOURCE_TX_HASH: rejectionSource, REJECTION_CREDITCOIN_TX_HASH: rejectionCreditcoin, REJECTION_CODE: "UNDERPAID" });
console.log(JSON.stringify(await captureEvidence()));

function privateKey(value: string): Hex {
  const key = (value.startsWith("0x") ? value : `0x${value}`) as Hex;
  if (!/^0x[0-9a-fA-F]{64}$/.test(key)) throw new Error("Invalid private key");
  return key;
}

function proofArgument(proof: ProofBundle) {
  return { chainKey: proof.chainKey, height: proof.blockHeight, encodedTransaction: proof.encodedTransaction, merkleProof: { root: proof.merkleRoot, siblings: proof.siblings }, continuityProof: { lowerEndpointDigest: proof.lowerEndpointDigest, roots: proof.continuityRoots } };
}

async function waitForProof(txHash: Hex) {
  for (let attempt = 1; attempt <= 60; attempt++) {
    try { return await attestcoin.getProof({ chainKey: sourceChainKey, txHash }); }
    catch (error) { if (!(error instanceof ProofNotReadyError)) throw error; }
    console.log(`Waiting for Attestcoin proof (${attempt}/60)...`);
    await new Promise((resolve) => setTimeout(resolve, 15_000));
  }
  throw new Error("Attestcoin proof timeout");
}

async function confirmedSource(label: string, abi: any, address: Address, functionName: string, args: readonly unknown[]) {
  const hash = await sourceWallet.writeContract({ abi, address, functionName, args } as any);
  const receipt = await sourcePublic.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`${label} reverted`);
  console.log(`${label}: ${hash}`);
  return hash;
}

async function confirmedCreditcoin(label: string, functionName: "registerInvoice" | "registerPayRun" | "settleInvoice" | "settlePayRun", args: readonly unknown[]) {
  const hash = await creditcoinWallet.writeContract({ abi: settlementAbi, address: settlement, functionName, args } as any);
  const receipt = await creditcoinPublic.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`${label} reverted`);
  console.log(`${label}: ${hash}`);
  return hash;
}
