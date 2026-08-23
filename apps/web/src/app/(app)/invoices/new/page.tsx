"use client";
import { Badge, Button, Card, formatTokenAmount, parseTokenAmountToAtomic } from "@credo/ui";
import { TokenPicker } from "../../../../components/token-picker";
import { useRef, useState, type FormEvent } from "react";
export default function NewInvoicePage() {
  const [error, setError] = useState("");
  const key = useRef("");
  const [preview, setPreview] = useState("0.00 USDC");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    key.current ||= crypto.randomUUID();
    const form = new FormData(event.currentTarget);
    let amountAtomic: string;
    try {
      amountAtomic = parseTokenAmountToAtomic(String(form.get("amount")));
    } catch {
      return setError("Invalid amount — use a number like 5000 or 125.50");
    }
    const body = { token: form.get("token"), receiver: form.get("receiver"), amountAtomic, expiresAt: form.get("expiresAt"), idempotencyKey: key.current };
    const response = await fetch("/api/invoices", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json();
    if (!response.ok) return setError(result.error);
    location.href = `/invoices/${result.invoice.id}`;
  }
  return <main className="dashboard"><header className="page-heading"><div><p className="eyebrow">INVOICES / NEW</p><h1>Create invoice</h1></div></header><Card><form className="operation-form" onSubmit={submit}><TokenPicker /><label>Receiver address<input required name="receiver" pattern="0x[0-9a-fA-F]{40}" /></label><label>Amount (USDC)<input required name="amount" inputMode="decimal" pattern="\d+(\.\d{1,6})?" placeholder="5000.00" onInput={(event) => { const raw = String((event.target as HTMLInputElement).value).trim(); setPreview(/^\d+(\.\d{1,6})?$/.test(raw) ? `${raw} USDC` : "0.00 USDC"); }} /><small className="field-hint">Entered as USDC — stored precisely in atomic units (6 decimals)</small></label><p className="muted">Invoice amount: <strong>{preview}</strong></p><label>Expires at<input required name="expiresAt" type="datetime-local" /></label><Button type="submit">Create draft</Button>{error && <p role="alert">{error}</p>}</form></Card></main>;
}
