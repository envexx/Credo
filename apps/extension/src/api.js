const ORIGIN = "http://localhost:3000";
export const captureUrl = (context) => `${ORIGIN}/capture?${new URLSearchParams({ sourceChainKey: context.sourceChainKey, sourceTxHash: context.txHash })}`;
