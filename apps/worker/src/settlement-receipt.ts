import { decodeEventLog, getAddress, keccak256, stringToHex, TransactionReceiptNotFoundError, type Address, type Hex, type PublicClient } from "viem";
import type { SettlementEvent } from "./index-settlement-events.js";

const settlementEvent = [{ type: "event", name: "SettlementFinalized", inputs: [
  { indexed: true, name: "obligationId", type: "bytes32" }, { indexed: true, name: "replayKey", type: "bytes32" },
  { indexed: true, name: "token", type: "address" }, { indexed: false, name: "receiver", type: "address" },
  { indexed: false, name: "settledAmount", type: "uint256" }, { indexed: false, name: "excessAmount", type: "uint256" },
] }] as const;
const transferTopic = keccak256(stringToHex("Transfer(address,address,uint256)"));

type SubmittedPayment = { onchainId: Hex; sourceChainKey: bigint; sourceTxHash: Hex; creditcoinTxHash: Hex; token: string };

export function settlementConfirmer(input: { creditcoin: PublicClient; source: PublicClient; contract: Address; confirmations: bigint }) {
  return async (payment: SubmittedPayment): Promise<SettlementEvent | null> => {
    let receipt;
    try { receipt = await input.creditcoin.getTransactionReceipt({ hash: payment.creditcoinTxHash }); }
    catch (error) { if (error instanceof TransactionReceiptNotFoundError) return null; throw error; }
    if (receipt.status !== "success") throw new Error("Creditcoin settlement reverted");
    if ((await input.creditcoin.getBlockNumber()) - receipt.blockNumber + 1n < input.confirmations) return null;

    const matchingLogs = receipt.logs.filter((log) => log.address.toLowerCase() === input.contract.toLowerCase()).flatMap((log) => {
      try {
        const decoded = decodeEventLog({ abi: settlementEvent, data: log.data, topics: log.topics });
        return decoded.eventName === "SettlementFinalized" && decoded.args.obligationId.toLowerCase() === payment.onchainId.toLowerCase()
          ? [{ log, args: decoded.args }]
          : [];
      } catch { return []; }
    });
    if (matchingLogs.length !== 1) throw new Error("Invalid Creditcoin settlement receipt");
    const { log, args } = matchingLogs[0]!;
    const [sourceReceipt, sourceTransaction, creditcoinBlock] = await Promise.all([
      input.source.getTransactionReceipt({ hash: payment.sourceTxHash }),
      input.source.getTransaction({ hash: payment.sourceTxHash }),
      input.creditcoin.getBlock({ blockNumber: receipt.blockNumber }),
    ]);
    if (sourceReceipt.status !== "success") throw new Error("Source payment reverted");
    const token = getAddress(payment.token);
    const sourceLog = sourceReceipt.logs.find((candidate) => candidate.address.toLowerCase() === token.toLowerCase() && candidate.topics[0]?.toLowerCase() === transferTopic.toLowerCase());
    if (!sourceLog) throw new Error("Source transfer log not found");

    return {
      onchainObligationId: args.obligationId,
      replayKey: args.replayKey,
      sourceChainKey: payment.sourceChainKey,
      sourceBlockHeight: sourceReceipt.blockNumber,
      sourceTransactionIndex: BigInt(sourceReceipt.transactionIndex),
      sourceTxHash: payment.sourceTxHash,
      sourceLogIndex: sourceLog.logIndex,
      creditcoinTxHash: payment.creditcoinTxHash,
      creditcoinLogIndex: log.logIndex,
      token: args.token,
      sender: sourceTransaction.from,
      receiver: args.receiver,
      settledAmountAtomic: args.settledAmount,
      excessAmountAtomic: args.excessAmount,
      finalizedAt: new Date(Number(creditcoinBlock.timestamp) * 1_000),
    };
  };
}
