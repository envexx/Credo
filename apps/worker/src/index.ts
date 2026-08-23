import { AttestcoinClient, type ProofBundle } from "@credo/attestcoin";
import { db, heartbeatWorker, leaseNextJob } from "@credo/database";
import { createPublicClient, createWalletClient, defineChain, http, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { processVerificationJob } from "./process-verification-job.js";
import { settlementConfirmer } from "./settlement-receipt.js";

const proofInput = {
  type: "tuple",
  components: [
    { name: "chainKey", type: "uint64" }, { name: "height", type: "uint64" }, { name: "encodedTransaction", type: "bytes" },
    { name: "merkleProof", type: "tuple", components: [{ name: "root", type: "bytes32" }, { name: "siblings", type: "tuple[]", components: [{ name: "hash", type: "bytes32" }, { name: "isLeft", type: "bool" }] }] },
    { name: "continuityProof", type: "tuple", components: [{ name: "lowerEndpointDigest", type: "bytes32" }, { name: "roots", type: "bytes32[]" }] },
  ],
} as const;
const abi = [
  { type: "function", name: "settleInvoice", stateMutability: "nonpayable", inputs: [{ name: "invoiceId", type: "bytes32" }, proofInput], outputs: [] },
  { type: "function", name: "settlePayRun", stateMutability: "nonpayable", inputs: [{ name: "payRunId", type: "bytes32" }, proofInput], outputs: [] },
] as const;

const PK_PATTERN = /^0x[0-9a-fA-F]{64}$/;

/** Accepts keys stored with or without the 0x prefix; rejects malformed values with a clear error. */
function normalizePrivateKey(value: string | undefined): Hex | undefined {
  if (!value) return undefined;
  const raw = value.trim();
  const key = (raw.startsWith("0x") ? raw : `0x${raw}`) as Hex;
  if (!PK_PATTERN.test(key)) throw new Error("Invalid relayer private key format");
  return key;
}

function environment() {
  const rpcUrl = process.env.CREDITCOIN_RPC_URL;
  const privateKey = normalizePrivateKey(process.env.SOURCE_DEPLOYER_PRIVATE_KEY ?? process.env.CREDITCOIN_RELAYER_PRIVATE_KEY);
  const contract = process.env.CREDO_SETTLEMENT_ADDRESS as Address | undefined;
  const proofUrl = process.env.PROOF_API_BASE_URL;
  const sourceRpcUrl = process.env.SOURCE_RPC_URL;
  const chainId = Number(process.env.CHAIN_ID);
  const confirmations = BigInt(process.env.CREDITCOIN_CONFIRMATIONS ?? "3");
  if (!rpcUrl || !sourceRpcUrl || !privateKey || !contract || !proofUrl || !Number.isSafeInteger(chainId) || confirmations <= 0n) throw new Error("Worker is not configured");
  const chain = defineChain({ id: chainId, name: "Creditcoin", nativeCurrency: { name: "CTC", symbol: "CTC", decimals: 18 }, rpcUrls: { default: { http: [rpcUrl] } } });
  const creditcoin = createPublicClient({ chain, transport: http(rpcUrl) });
  const wallet = createWalletClient({ account: privateKeyToAccount(privateKey), chain, transport: http(rpcUrl) });
  return {
    attestcoin: new AttestcoinClient(proofUrl),
    settlement: {
      submitInvoice: (onchainId: Hex, proof: ProofBundle) => wallet.writeContract({ abi, address: contract, functionName: "settleInvoice", args: [onchainId, proofArgument(proof)] }),
      submitPayRun: (onchainId: Hex, proof: ProofBundle) => wallet.writeContract({ abi, address: contract, functionName: "settlePayRun", args: [onchainId, proofArgument(proof)] }),
      confirm: settlementConfirmer({ creditcoin, source: createPublicClient({ transport: http(sourceRpcUrl) }), contract, confirmations }),
    },
  };
}

const proofArgument = (proof: ProofBundle) => ({ chainKey: proof.chainKey, height: proof.blockHeight, encodedTransaction: proof.encodedTransaction, merkleProof: { root: proof.merkleRoot, siblings: proof.siblings }, continuityProof: { lowerEndpointDigest: proof.lowerEndpointDigest, roots: proof.continuityRoots } });

async function main() {
  await runLoop();
}

if (process.env.NODE_ENV !== "test") main().catch((error) => { console.error(error); process.exit(1); });

export { runLoop };

/** Never-throws daemon loop: transient errors are logged and retried instead of crashing the service. */
async function runLoop() {
  const workerId = process.env.WORKER_ID ?? `worker-${process.pid}-${Date.now()}`;
  const deps = environment();
  let lastHeartbeat = 0;
  for (;;) {
    try {
      if (Date.now() - lastHeartbeat >= 15_000) { await heartbeatWorker(db, workerId); lastHeartbeat = Date.now(); }
      const job = await leaseNextJob(db, workerId, new Date());
      if (job) await processVerificationJob(job.id, { db, workerId, ...deps });
      else await new Promise((resolve) => setTimeout(resolve, 2_000));
    } catch (error) {
      // Transient errors (RPC hiccups, Prisma transaction timeouts) must not kill the daemon.
      console.error(error);
      await new Promise((resolve) => setTimeout(resolve, 5_000));
    }
  }
}

export { indexSettlementEvents } from "./index-settlement-events.js";
export { processVerificationJob } from "./process-verification-job.js";
