import { encodePacked, keccak256 } from "viem";
import type { ReplayIdentity } from "./types.js";

export const replayKey = ({ chainKey, blockHeight, transactionIndex }: ReplayIdentity) =>
  keccak256(encodePacked(["uint64", "uint64", "uint64"], [chainKey, blockHeight, transactionIndex]));
