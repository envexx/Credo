import type { Hex } from "viem";

export type ReplayIdentity = {
  chainKey: bigint;
  blockHeight: bigint;
  transactionIndex: bigint;
};

export type ProofRequest = { chainKey: bigint; txHash: Hex };

export type ProofBundle = ReplayIdentity & {
  encodedTransaction: Hex;
  merkleRoot: Hex;
  siblings: readonly { hash: Hex; isLeft: boolean }[];
  lowerEndpointDigest: Hex;
  continuityRoots: readonly Hex[];
};
