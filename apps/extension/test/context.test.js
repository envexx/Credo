import test from "node:test";
import assert from "node:assert/strict";
import { paymentContext, validMessage } from "../src/context.js";
import { captureUrl } from "../src/api.js";
const hash = `0x${"ab".repeat(32)}`;

test("matches only supported explorer origins", () => {
  assert.deepEqual(paymentContext(`https://sepolia.etherscan.io/tx/${hash}`), { txHash: hash, sourceChainKey: "1" });
  assert.equal(paymentContext(`https://creditcoin-testnet.blockscout.com/tx/${hash}`), null);
  assert.equal(paymentContext(`https://evil.example/tx/${hash}`), null);
});
test("rejects malformed extension messages", () => {
  assert.equal(validMessage({ type: "PAYMENT_CONTEXT", txHash: hash, sourceChainKey: "11155111" }), true);
  assert.equal(validMessage({ type: "PAYMENT_CONTEXT", txHash: "0x12", sourceChainKey: "0" }), false);
});
test("hands payment context to the same-origin ProofPay capture page", () => {
  assert.equal(captureUrl({ txHash: hash, sourceChainKey: "1" }), `http://localhost:3000/capture?sourceChainKey=1&sourceTxHash=${hash}`);
});
