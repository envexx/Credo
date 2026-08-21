"use client";

import { useEffect, useState } from "react";

type WalletProvider = { request: (input: { method: string; params?: unknown[] }) => Promise<unknown> };
type Session = { organization: { name: string }; member: { walletAddress: string; role: string } };
const shortAddress = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;

export function WalletSession() {
  const [session, setSession] = useState<Session>();
  const [status, setStatus] = useState("Checking wallet session…");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/organizations/current")
      .then(async (response) => response.ok ? setSession(await response.json()) : setStatus("Wallet not connected"))
      .catch(() => setStatus("Wallet not connected"));
  }, []);

  async function connect() {
    const provider = (window as Window & { ethereum?: WalletProvider }).ethereum;
    if (!provider) return setStatus("Install an Ethereum wallet first");
    setBusy(true);
    setStatus("Waiting for wallet…");
    try {
      const [address] = await provider.request({ method: "eth_requestAccounts" }) as string[];
      const challengeResponse = await fetch("/api/auth/challenge", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ address, purpose: "SIGN_IN" }),
      });
      const challenge = await challengeResponse.json();
      if (!challengeResponse.ok) throw new Error(challenge.error);
      const signature = await provider.request({ method: "personal_sign", params: [challenge.message, address] });
      const verifyResponse = await fetch("/api/auth/verify", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ address, message: challenge.message, signature }),
      });
      if (!verifyResponse.ok) throw new Error((await verifyResponse.json()).error);
      window.location.reload();
    } catch (error) {
      setStatus(error instanceof Error && error.message ? error.message : "Wallet connection cancelled");
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (response.ok) window.location.reload();
    else { setStatus("Could not revoke session"); setBusy(false); }
  }

  if (session) return <div className="sidebar__org"><small>CONNECTED WORKSPACE</small><strong>{session.organization.name}</strong><span title={session.member.walletAddress}><i aria-hidden="true" />{shortAddress(session.member.walletAddress)} · {session.member.role}</span><button className="wallet-connect" type="button" onClick={disconnect} disabled={busy}>{busy ? "Revoking…" : "Disconnect"}</button></div>;

  return <div className="sidebar__org sidebar__wallet"><small>WALLET ACCESS</small><strong>{status}</strong><button className="wallet-connect" type="button" onClick={connect} disabled={busy}>{busy ? "Awaiting signature…" : "Connect wallet"}<span aria-hidden="true">↗</span></button></div>;
}
