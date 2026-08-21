import type { Hex } from "viem";
import type { ProofBundle, ProofRequest } from "./types.js";

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

export class ProofNotReadyError extends Error {}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isUint = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

const isHex = (value: unknown, bytes?: number): value is Hex =>
  typeof value === "string" && /^0x[0-9a-fA-F]*$/.test(value) && (bytes === undefined || value.length === 2 + bytes * 2);

function parseProof(value: unknown, requestedChainKey: bigint): ProofBundle | null {
  if (
    !isRecord(value) ||
    !isUint(value.chainKey) ||
    BigInt(value.chainKey) !== requestedChainKey ||
    !isUint(value.headerNumber) ||
    !isUint(value.txIndex) ||
    !isHex(value.txBytes) ||
    !isRecord(value.merkleProof) ||
    !isHex(value.merkleProof.root, 32) ||
    !Array.isArray(value.merkleProof.siblings) ||
    !isRecord(value.continuityProof) ||
    !isHex(value.continuityProof.lowerEndpointDigest, 32) ||
    !Array.isArray(value.continuityProof.roots)
  ) {
    return null;
  }

  const siblings: { hash: Hex; isLeft: boolean }[] = [];
  for (const sibling of value.merkleProof.siblings) {
    if (!isRecord(sibling) || !isHex(sibling.hash, 32) || typeof sibling.isLeft !== "boolean") {
      return null;
    }
    siblings.push({ hash: sibling.hash, isLeft: sibling.isLeft });
  }

  const continuityRoots: Hex[] = [];
  for (const root of value.continuityProof.roots) {
    if (!isHex(root, 32)) {
      return null;
    }
    continuityRoots.push(root);
  }

  return {
    chainKey: BigInt(value.chainKey),
    blockHeight: BigInt(value.headerNumber),
    transactionIndex: BigInt(value.txIndex),
    encodedTransaction: value.txBytes,
    merkleRoot: value.merkleProof.root,
    siblings,
    lowerEndpointDigest: value.continuityProof.lowerEndpointDigest,
    continuityRoots,
  };
}

export class AttestcoinClient {
  private readonly proofApiBaseUrl: string;
  private readonly fetcher: Fetcher;

  constructor(proofApiBaseUrl: string, fetcher: Fetcher = fetch) {
    this.proofApiBaseUrl = proofApiBaseUrl;
    this.fetcher = fetcher;
  }

  async getProof({ chainKey, txHash }: ProofRequest): Promise<ProofBundle> {
    const response = await this.fetcher(`${this.proofApiBaseUrl}/api/v1/proof-by-tx/${chainKey}/${txHash}`);
    if ([404, 409, 422, 425].includes(response.status)) throw new ProofNotReadyError("Attestcoin proof is not ready");
    if (!response.ok) {
      throw new Error(`Attestcoin proof request failed: HTTP ${response.status}`);
    }

    const proof = parseProof(await response.json(), chainKey);
    if (!proof) {
      throw new Error("Invalid Attestcoin proof response");
    }

    return proof;
  }
}
