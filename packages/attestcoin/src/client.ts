import type { Hex } from "viem";
import { z } from "zod";
import type { ProofBundle, ProofRequest } from "./types";

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

const hex = z.string().regex(/^0x[0-9a-fA-F]*$/);
const proofResponse = z.object({
  chainKey: z.number().int().nonnegative().safe(),
  headerNumber: z.number().int().nonnegative().safe(),
  txIndex: z.number().int().nonnegative().safe(),
  txBytes: hex,
  merkleProof: z.object({
    root: hex.length(66),
    siblings: z.array(z.object({ hash: hex.length(66), isLeft: z.boolean() })),
  }),
  continuityProof: z.object({
    lowerEndpointDigest: hex.length(66),
    roots: z.array(hex.length(66)),
  }),
});

export class AttestcoinClient {
  constructor(
    private readonly proofApiBaseUrl: string,
    private readonly fetcher: Fetcher = fetch,
  ) {}

  async getProof({ chainKey, txHash }: ProofRequest): Promise<ProofBundle> {
    const response = await this.fetcher(`${this.proofApiBaseUrl}/api/v1/proof-by-tx/${chainKey}/${txHash}`);
    if (!response.ok) {
      throw new Error(`Attestcoin proof request failed: HTTP ${response.status}`);
    }

    const parsed = proofResponse.safeParse(await response.json());
    if (!parsed.success) {
      throw new Error("Invalid Attestcoin proof response");
    }

    const proof = parsed.data;
    return {
      chainKey: BigInt(proof.chainKey),
      blockHeight: BigInt(proof.headerNumber),
      transactionIndex: BigInt(proof.txIndex),
      encodedTransaction: proof.txBytes as Hex,
      merkleRoot: proof.merkleProof.root as Hex,
      siblings: proof.merkleProof.siblings.map(({ hash, isLeft }) => ({ hash: hash as Hex, isLeft })),
      lowerEndpointDigest: proof.continuityProof.lowerEndpointDigest as Hex,
      continuityRoots: proof.continuityProof.roots.map((root) => root as Hex),
    };
  }
}
