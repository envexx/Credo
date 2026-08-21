import { expect, it, vi } from "vitest";
import { sendWalletPayment } from "./wallet-payment-button";

it("switches to the configured chain and sends the server-built transaction", async () => {
  const hash = `0x${"11".repeat(32)}`; const request = vi.fn()
    .mockResolvedValueOnce("0x1")
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(["0x0000000000000000000000000000000000000001"])
    .mockResolvedValueOnce("0x5208")
    .mockResolvedValueOnce(hash);
  const onEstimate = vi.fn();
  await expect(sendWalletPayment({ request }, { to: "0x0000000000000000000000000000000000000002", data: "0x1234", walletChainId: 11155111 }, onEstimate)).resolves.toBe(hash);
  expect(onEstimate).toHaveBeenCalledWith(21000n);
  expect(request.mock.calls.map(([input]) => input.method)).toEqual(["eth_chainId", "wallet_switchEthereumChain", "eth_requestAccounts", "eth_estimateGas", "eth_sendTransaction"]);
});
