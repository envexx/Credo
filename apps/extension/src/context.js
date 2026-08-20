const SOURCES = new Map([
  ["sepolia.etherscan.io", "11155111"],
  ["creditcoin-testnet.blockscout.com", "102031"]
]);
const TX = /(?:^|\/tx\/|\b)(0x[0-9a-f]{64})(?:\b|$)/i;

export function paymentContext(value) {
  let host = "";
  try { host = new URL(value).hostname.toLowerCase(); } catch {}
  if (host && !SOURCES.has(host)) return null;
  const txHash = value.match(TX)?.[1]?.toLowerCase();
  if (!txHash) return null;
  return { txHash, sourceChainKey: SOURCES.get(host) ?? "11155111" };
}

export function validMessage(value) {
  return !!value && typeof value === "object" && value.type === "PAYMENT_CONTEXT" &&
    typeof value.txHash === "string" && /^0x[0-9a-f]{64}$/.test(value.txHash) &&
    typeof value.sourceChainKey === "string" && /^[1-9][0-9]*$/.test(value.sourceChainKey);
}
