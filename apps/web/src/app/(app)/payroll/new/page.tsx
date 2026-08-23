"use client";
import { Button, Card, parseTokenAmountToAtomic } from "@credo/ui";
import { TokenPicker } from "../../../../components/token-picker";
import { useRef, useState, type FormEvent } from "react";
export default function NewPayRunPage() {
  const [error, setError] = useState(""); const key = useRef("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); key.current ||= crypto.randomUUID();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const items = String(values.items).split(/\r?\n/).filter(Boolean).map((line) => { const parts = line.split(",").map((part) => part.trim()); return { receiver: parts[0] ?? "", amountAtomic: parseTokenAmountToAtomic(parts[1] ?? "") }; });
      const response = await fetch("/api/payruns", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: values.token, expiresAt: values.expiresAt, items, idempotencyKey: key.current }) });
      const result = await response.json(); if (!response.ok) return setError(result.error); location.href = `/payroll/${result.payRun.id}`;
    } catch (reason) {
      setError(reason instanceof Error && reason.message === "Invalid amount" ? "Invalid amount in recipients — use USDC values like 0x123…,250.75" : String(reason));
    }
  }
  return <main className="dashboard"><header className="page-heading"><div><p className="eyebrow">PAYROLL / NEW</p><h1>Create pay run</h1></div></header><Card><form className="operation-form" onSubmit={submit}><TokenPicker /><label>Recipients (one address,USDC-amount per line)<textarea required name="items" rows={6} placeholder={"0x123…,5000\\n0x456…,1250.50"} /><small className="field-hint">Amounts entered as USDC — converted to atomic units automatically</small></label><label>Expires at<input required name="expiresAt" type="datetime-local" /></label><Button type="submit">Create draft</Button>{error && <p role="alert">{error}</p>}</form></Card></main>;
}
