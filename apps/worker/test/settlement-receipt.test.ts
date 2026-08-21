import { encodeAbiParameters, encodeEventTopics, keccak256, parseAbiParameters, stringToHex, type PublicClient } from "viem";
import { expect, it, vi } from "vitest";
import { settlementConfirmer } from "../src/settlement-receipt";

const event = [{ type: "event", name: "SettlementFinalized", inputs: [
  { indexed: true, name: "obligationId", type: "bytes32" }, { indexed: true, name: "replayKey", type: "bytes32" },
  { indexed: true, name: "token", type: "address" }, { indexed: false, name: "receiver", type: "address" },
  { indexed: false, name: "settledAmount", type: "uint256" }, { indexed: false, name: "excessAmount", type: "uint256" },
] }] as const;

it("builds a finalized settlement event from confirmed chain receipts", async () => {
  const contract = "0x0000000000000000000000000000000000000001"; const token = "0x0000000000000000000000000000000000000002"; const receiver = "0x0000000000000000000000000000000000000003"; const sender = "0x0000000000000000000000000000000000000004";
  const onchainId = `0x${"11".repeat(32)}` as const; const replayKey = `0x${"22".repeat(32)}` as const; const sourceTxHash = `0x${"33".repeat(32)}` as const; const creditcoinTxHash = `0x${"44".repeat(32)}` as const;
  const creditcoin = { getTransactionReceipt: vi.fn().mockResolvedValue({ status: "success", blockNumber: 20n, logs: [{ address: contract, topics: encodeEventTopics({ abi: event, eventName: "SettlementFinalized", args: { obligationId: onchainId, replayKey, token } }), data: encodeAbiParameters(parseAbiParameters("address, uint256, uint256"), [receiver, 500n, 0n]), logIndex: 2 }] }), getBlockNumber: vi.fn().mockResolvedValue(22n), getBlock: vi.fn().mockResolvedValue({ timestamp: 1_900_000_000n }) } as unknown as PublicClient;
  const source = { getTransactionReceipt: vi.fn().mockResolvedValue({ status: "success", blockNumber: 10n, transactionIndex: 3, logs: [{ address: token, topics: [keccak256(stringToHex("Transfer(address,address,uint256)"))], logIndex: 1 }] }), getTransaction: vi.fn().mockResolvedValue({ from: sender }) } as unknown as PublicClient;
  const result = await settlementConfirmer({ creditcoin, source, contract, confirmations: 3n })({ onchainId, sourceChainKey: 1n, sourceTxHash, creditcoinTxHash, token });
  expect(result).toMatchObject({ onchainObligationId: onchainId, replayKey, sourceBlockHeight: 10n, sourceTransactionIndex: 3n, sourceLogIndex: 1, creditcoinLogIndex: 2, sender, receiver, settledAmountAtomic: 500n });
});
