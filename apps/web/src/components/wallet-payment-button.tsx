"use client";

import { Button } from "@proofpay/ui";
import { useState } from "react";

type Provider = { request(input: { method: string; params?: unknown[] }): Promise<unknown> };
export type WalletPaymentRequest = { to: string; data: string; walletChainId: number };

export async function sendWalletPayment(provider: Provider, request: WalletPaymentRequest, onEstimate?: (gas: bigint) => void) {
  const chainId = `0x${request.walletChainId.toString(16)}`;
  if (await provider.request({ method: "eth_chainId" }) !== chainId) await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
  const [from] = await provider.request({ method: "eth_requestAccounts" }) as string[];
  const transaction = { from, to: request.to, data: request.data };
  const estimate = await provider.request({ method: "eth_estimateGas", params: [transaction] });
  if (typeof estimate !== "string" || !/^0x[0-9a-fA-F]+$/.test(estimate)) throw new Error("Wallet could not estimate transaction gas");
  onEstimate?.(BigInt(estimate));
  const hash = await provider.request({ method: "eth_sendTransaction", params: [transaction] });
  if (typeof hash !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(hash)) throw new Error("Wallet returned an invalid transaction hash");
  return hash;
}

export function WalletPaymentButton({ request, onSubmitted }: { request: WalletPaymentRequest; onSubmitted(hash: string): Promise<void> }) {
  const [status, setStatus] = useState(""); const [busy, setBusy] = useState(false);
  async function pay() {
    const provider = (window as Window & { ethereum?: Provider }).ethereum;
    if (!provider) return setStatus("Install MetaMask or another Ethereum wallet first.");
    setBusy(true); setStatus("Waiting for wallet…");
    try {
      const hash = await sendWalletPayment(provider, request, (gas) => setStatus(`Estimated gas ${gas.toLocaleString()}. Confirm in wallet…`));
      setStatus("Transaction submitted. Starting proof verification…");
      await onSubmitted(hash);
    } catch (error) {
      const code = typeof error === "object" && error && "code" in error ? Number(error.code) : 0;
      setStatus(code === 4001 ? "Transaction rejected in wallet." : code === 4902 ? "Ethereum Sepolia is not configured in this wallet." : error instanceof Error && error.message ? error.message : "Payment cancelled");
      setBusy(false);
    }
  }
  return <div className="wallet-payment"><Button type="button" onClick={pay} disabled={busy}>{busy ? "Payment submitted…" : "Pay with wallet"}</Button>{status && <p role="status">{status}</p>}</div>;
}
